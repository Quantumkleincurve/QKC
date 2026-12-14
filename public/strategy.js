'use strict';
const $=id=>document.getElementById(id);
const money=v=>v.toLocaleString('en-US',{style:'currency',currency:'USD'});
const pct=v=>v.toFixed(2)+'%';
function row(id,values){const tr=document.createElement('tr');for(const v of values){const td=document.createElement('td');td.textContent=v;tr.append(td)}$(id).append(tr)}
function plot(series){
 const svg=$('chart'),ns='http://www.w3.org/2000/svg';svg.replaceChildren();
 const keys=['hold','lp','rebalance'],values=series.flatMap(p=>keys.map(k=>p[k]));
 const lo=Math.min(...values),hi=Math.max(...values),span=hi-lo||1;
 for(let j=0;j<keys.length;j++){
  const line=document.createElementNS(ns,'polyline');
  line.setAttribute('points',series.map((p,i)=>(20+i*760/(series.length-1))+','+(260-(p[keys[j]]-lo)*240/span)).join(' '));
  line.setAttribute('stroke',['#28dfff','#ff37d7','#fff0a5'][j]);line.setAttribute('stroke-width','3');line.setAttribute('fill','none');svg.append(line);
 }
}
$('scenario').addEventListener('submit',async e=>{
 e.preventDefault();$('run').disabled=true;for(const id of ['results','stress','chart'])$(id).replaceChildren();$('risk').textContent='';$('limits').textContent='';$('status').textContent='Loading completed daily candles…';
 try{
  const q=new URLSearchParams();for(const k of ['days','budget','interval','cost'])q.set(k,$(k).value);
  const r=await fetch('/api/strategy?'+q,{signal:AbortSignal.timeout(20000)}),d=await r.json();
  if(!r.ok||d.mode!=='research-only'||d.executionEnabled!==false)throw Error(d.error||'Replay unavailable');
  $('status').textContent=d.source+'\n'+new Date(d.startTime*1000).toISOString().slice(0,10)+' to '+new Date(d.endTime*1000).toISOString().slice(0,10)+' (candle start dates UTC) · '+d.periods+' daily return intervals. No transaction submitted.';
  for(const [key,label] of [['hold','Passive 50/50'],['lp','Constant-product proxy'],['rebalance','Periodic rebalance']]){const s=d.strategies[key];row('results',[label,money(s.endingValue),pct(s.returnPct),pct(s.maxDrawdownPct),pct(s.annualizedVolatilityPct)])}
  plot(d.series);
  $('risk').textContent='SENTINEL market-risk heuristic: '+d.market.riskScore+'/100\nSOL annualised volatility: '+pct(d.market.annualizedVolatilityPct)+'\nSOL max drawdown: '+pct(d.market.maxDrawdownPct)+'\nLP divergence vs passive hold: '+pct(d.impermanentLossPct)+'\nAssumed rebalance costs: '+money(d.strategies.rebalance.costs);
  for(const s of d.stress)row('stress',[pct(s.shockPct),money(s.holdValue),money(s.lpValue),pct(s.ilPct)]);
  $('limits').textContent=d.limitations.join('\n');
 }catch(e){$('status').textContent=e.message+' — no synthetic fallback.'}finally{$('run').disabled=false}
});