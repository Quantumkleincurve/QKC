'use strict';
// Independent, research-only daily-close models. No external SDK or signing.
const DAY=86400;
const BPS=10000;
function bounded(v,min,max,label){if(typeof v!=='number'||!Number.isFinite(v)||v<min||v>max)throw new RangeError('Invalid '+label);return v;}
function validate(candles){
  if(!Array.isArray(candles)||candles.length<3||candles.length>366)throw new RangeError('Expected 3–366 daily closes');
  return candles.map((c,i)=>{
    if(!c||!Number.isSafeInteger(c.time)||c.time%DAY!==0||c.time<0||
      (i&&c.time-candles[i-1].time!==DAY))throw new RangeError('Missing, duplicate or irregular daily timestamps');
    return {time:c.time,close:bounded(c.close,0.000001,10000000,'price')};
  });
}
function impermanentLoss(ratio){
  bounded(ratio,1e-12,1e12,'price ratio');
  return Math.min(0,2*Math.sqrt(ratio)/(1+ratio)-1);
}
function stats(values){
  let high=values[0],maxDrawdown=0;
  const returns=[];
  for(let i=0;i<values.length;i++){
    high=Math.max(high,values[i]);maxDrawdown=Math.max(maxDrawdown,1-values[i]/high);
    if(i)returns.push(Math.log(values[i]/values[i-1]));
  }
  const mean=returns.reduce((a,b)=>a+b,0)/returns.length;
  const volatility=Math.sqrt(returns.reduce((a,b)=>a+(b-mean)**2,0)/(returns.length-1))*Math.sqrt(365);
  return {endingValue:values.at(-1),returnPct:(values.at(-1)/values[0]-1)*100,
    maxDrawdownPct:maxDrawdown*100,annualizedVolatilityPct:volatility*100};
}
function backtest({candles,budget=1000,rebalanceDays=7,costBps=30}){
  const data=validate(candles);
  bounded(budget,1,1000000,'budget');bounded(costBps,0,1000,'cost bps');
  if(!Number.isInteger(rebalanceDays)||rebalanceDays<1||rebalanceDays>90)throw new RangeError('Invalid rebalance interval');
  const start=data[0].close;
  let units=budget/2/start,cash=budget/2,turnover=0,costs=0,rebalances=0;
  const series=[];
  for(let i=0;i<data.length;i++){
    const {time,close}=data[i],ratio=close/start;
    const hold=budget*(1+ratio)/2,lp=budget*Math.sqrt(ratio);
    if(i&&i%rebalanceDays===0){
      const assetValue=units*close,total=assetValue+cash;
      // Post-cost target: solve exact half allocation under a symmetric fee on traded notional.
      const rate=costBps/BPS,delta=total/2-assetValue;
      const trade=delta>=0?delta/(1+rate/2):delta/(1-rate/2);
      const fee=Math.abs(trade)*rate;
      units+=trade/close;cash-=trade+fee;
      turnover+=Math.abs(trade);costs+=fee;rebalances++;
    }
    series.push({time,close,hold,lp,rebalance:units*close+cash,ilPct:impermanentLoss(ratio)*100});
  }
  const market=stats(data.map(x=>x.close));
  // Explicit heuristic: market risk only, not an independently calibrated probability.
  const riskScore=Math.round(Math.min(100,market.annualizedVolatilityPct*0.5+market.maxDrawdownPct));
  const final=series.at(-1),hold=stats(series.map(x=>x.hold)),lp=stats(series.map(x=>x.lp)),
    rebalance=stats(series.map(x=>x.rebalance));
  return {version:'qkc-strategy-v1',mode:'research-only',executionEnabled:false,assumptions:{budget,rebalanceDays,costBps,lpFees:0,quoteAsset:'USD cash proxy',initialAllocation:'50% SOL / 50% USD'},
    periods:data.length-1,startTime:data[0].time,endTime:data.at(-1).time,
    market:{...market,riskScore},strategies:{hold,lp,rebalance:{...rebalance,turnover,costs,rebalances}},
    impermanentLossPct:final.ilPct,series,
    stress:[-50,-30,-15,15,30,50].map(shock=>{
      const r=1+shock/100;
      return {shockPct:shock,holdValue:budget*(1+r)/2,lpValue:budget*Math.sqrt(r),ilPct:impermanentLoss(r)*100};
    })};
}
function krakenDaily(payload,days,now=Date.now()){
  if(!Number.isInteger(days)||days<7||days>180)throw new RangeError('Invalid historical window');
  if(!Number.isFinite(now)||!Array.isArray(payload?.error)||payload.error.length||!payload.result)throw new Error('Historical provider unavailable');
  const rows=payload.result.SOLUSD;
  if(!Array.isArray(rows)||rows.length>721)throw new Error('Unexpected SOL/USD response');
  const today=Math.floor(now/1000/DAY)*DAY;
  // Kraken always includes the current, unfinished OHLC candle as its final row.
  if(!Array.isArray(rows.at(-1))||rows.at(-1)[0]!==today)throw new Error('Stale or missing current candle marker');
  const closed=rows.slice(0,-1).slice(-(days+1));
  if(closed.length!==days+1||closed.at(-1)?.[0]!==today-DAY)throw new Error('Missing or stale closed candles');
  return validate(closed.map(r=>({time:r[0],close:typeof r[4]==='string'&&/^\d+(\.\d+)?$/.test(r[4])?Number(r[4]):NaN})));
}
module.exports={backtest,impermanentLoss,krakenDaily,validate};
