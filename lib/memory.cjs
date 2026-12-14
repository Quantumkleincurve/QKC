'use strict';
// Public, fixed-parameter research records only. Never accepts wallet data.
const {planAllocation}=require('./intelligence.cjs');
const {backtest,krakenDaily}=require('./strategy.cjs');
const MODEL='qkc-memory-v1', DAY=86400;
const MANDATE=Object.freeze({requestedCents:100000,peakRemainingCents:60000,lifetimeRemainingCents:50000,actionCapCents:20000});
const STRATEGY=Object.freeze({budget:1000,rebalanceDays:7,costBps:30});
function dayOf(now){if(!Number.isFinite(now))throw Error('Invalid clock');return new Date(now).toISOString().slice(0,10)}
function nextDay(day,n){return dayOf(Date.parse(day+'T00:00:00Z')+n*DAY*1000)}
function metric(s){return {endingValue:s.endingValue,returnPct:s.returnPct,maxDrawdownPct:s.maxDrawdownPct,annualizedVolatilityPct:s.annualizedVolatilityPct}}
function makeRecord({market,candles,now=Date.now()}){
  const day=dayOf(now),close=candles.at(-1);
  if(!close||close.time!==Math.floor(now/1000/DAY)*DAY-DAY)throw Error('Missing latest closed candle');
  const plan=planAllocation({...MANDATE,pools:market.pools,fetchedAt:market.fetchedAt,now});
  const replay=backtest({candles,...STRATEGY});
  if(replay.periods!==90)throw Error('Expected fixed 90-day benchmark');
  const record={version:MODEL,day,mode:'public-research-only',executionEnabled:false,
    market:{source:'Meteora DLMM Data API',fetchedAt:plan.fetchedAt},
    mandate:{...MANDATE},decision:{allocatedCents:plan.allocatedCents,unallocatedCents:plan.unallocatedCents,reasons:plan.reasons,
      allocations:plan.allocations.map(p=>({address:p.address,name:p.name,score:p.score,amountCents:p.amountCents,components:p.components,tokens:p.tokens})),
      rejected:plan.rejected.map(p=>({address:p.address,reasons:p.reasons})),
      scout:plan.agents.scout,sentinel:plan.agents.sentinel,veil:plan.agents.veil},
    performance:{source:'Kraken SOL/USD completed daily closes',startTime:replay.startTime,endTime:replay.endTime,
      entryClose:close.close,periods:replay.periods,assumptions:{...STRATEGY},market:replay.market,
      hold:metric(replay.strategies.hold),lp:metric(replay.strategies.lp),
      rebalance:{...metric(replay.strategies.rebalance),costs:replay.strategies.rebalance.costs,rebalances:replay.strategies.rebalance.rebalances},
      impermanentLossPct:replay.impermanentLossPct}};
  if(!Number.isFinite(record.performance.entryClose)||Buffer.byteLength(JSON.stringify(record))>60000)throw Error('Invalid research record');
  return record;
}
function historyView(records){
  const byDay=new Map(records.map(r=>[r.day,r]));
  return records.map(record=>{
    const targetDay=nextDay(record.day,7),later=byDay.get(targetDay);
    const base=record.performance.entryClose,close=later?.performance?.entryClose;
    const ready=Number.isFinite(base)&&base>0&&Number.isFinite(close)&&close>0;
    // Compare only actually archived closes exactly seven days apart.
    // Never infer missing outcomes, compound overlapping windows or claim realised P&L.
    const ratio=ready?close/base:null;
    return {...record,forward7d:{targetDay,status:ready?'observed':'not-observed',
      solReturnPct:ready?(ratio-1)*100:null,holdProxyReturnPct:ready?(ratio-1)*50:null,
      lpProxyReturnPct:ready?(Math.sqrt(ratio)-1)*100:null}};
  });
}
async function captureOnce({store,load,clock=Date.now}){
  const day=dayOf(clock()),existing=await store.get(day);
  if(existing)return {inserted:false,record:existing};
  const data=await load();
  const record=makeRecord({...data,now:clock()});
  if(record.day!==day)throw Error('UTC day changed during capture; retry explicitly');
  const inserted=await store.insert(record);
  const stored=await store.get(day);
  if(!stored)throw Error('Archive read-back unavailable');
  return {inserted,record:stored};
}
async function loadObservations(){
  const {pools}=require('./data');
  const [liquid,active,response]=await Promise.all([
    pools('','tvl:desc'),pools('','volume_24h:desc'),
    fetch('https://api.kraken.com/0/public/OHLC?pair=SOLUSD&interval=1440',{redirect:'error',signal:AbortSignal.timeout(12000),headers:{Accept:'application/json'}})
  ]);
  if(!response.ok)throw Error('Historical data unavailable');
  const candles=krakenDaily(await response.json(),90);
  const merged=new Map();
  for(const p of [...liquid.data,...active.data])if(!merged.has(p.address))merged.set(p.address,p);
  const fetchedAt=new Date(Math.min(Date.parse(liquid.fetchedAt),Date.parse(active.fetchedAt))).toISOString();
  return {market:{pools:[...merged.values()],fetchedAt},candles};
}
module.exports={MODEL,MANDATE,STRATEGY,makeRecord,historyView,captureOnce,loadObservations,dayOf};
