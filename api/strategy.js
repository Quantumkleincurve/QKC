'use strict';
const {route,fail}=require('../lib/data');
const {backtest,krakenDaily}=require('../lib/strategy.cjs');
function input(q,k,def,lo,hi,integer=false){
  if(q?.[k]===undefined)return def;
  const s=q[k];
  if(typeof s!=='string'||!/^\d{1,7}(\.\d{1,2})?$/.test(s))fail(400,'Invalid '+k);
  const n=Number(s);
  if(!Number.isFinite(n)||n<lo||n>hi||(integer&&!Number.isInteger(n)))fail(400,'Invalid '+k);
  return n;
}
module.exports=route('GET','public, s-maxage=300',async req=>{
  const days=input(req.query,'days',90,7,180,true),budget=input(req.query,'budget',1000,1,1000000),
    rebalanceDays=input(req.query,'interval',7,1,90,true),costBps=input(req.query,'cost',30,0,1000);
  let candles;
  try{
    const r=await fetch('https://api.kraken.com/0/public/OHLC?pair=SOLUSD&interval=1440',
      {redirect:'error',signal:AbortSignal.timeout(12000),headers:{Accept:'application/json'}});
    if(!r.ok)throw Error('Historical provider HTTP '+r.status);
    candles=krakenDaily(await r.json(),days);
  }catch{fail(502,'Historical SOL/USD data unavailable or incomplete; no synthetic data substituted')}
  return {...backtest({candles,budget,rebalanceDays,costBps}),
    source:'Kraken SOL/USD spot OHLC, completed UTC daily closes',
    limitations:['SOL/USD is a price proxy, not a specific Meteora DLMM pool',
      'Full-range constant-product proxy excludes LP fees, gas, slippage, and bin effects',
      'Rebalancing uses daily close prices and assumed proportional transaction cost; initial entry and final exit costs excluded',
      'No USDC depeg, yield, taxes, intraday drawdown or existing positions modeled',
      'Risk score is a transparent heuristic; historical results do not predict future returns']};
});
