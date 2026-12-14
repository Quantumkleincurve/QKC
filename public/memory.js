'use strict';
const $=id=>document.getElementById(id);
const usd=n=>(n/100).toLocaleString('en-US',{style:'currency',currency:'USD'});
const pct=n=>n===null?'Not observed':n.toFixed(2)+'%';
function row(id,values){const tr=document.createElement('tr');for(const v of values){const td=document.createElement('td');td.textContent=v;tr.append(td)}$(id).append(tr)}
async function refresh(){
 $('refresh').disabled=true;$('history').replaceChildren();$('allocations').replaceChildren();$('latest').textContent='';$('limits').textContent='';$('status').textContent='Reading durable research records…';
 try{
  const response=await fetch('/api/memory',{cache:'no-store',signal:AbortSignal.timeout(20000)}),d=await response.json();
  if(!response.ok||d.mode!=='public-research-only'||d.executionEnabled!==false)throw Error(d.error||'Archive unavailable');
  $('status').textContent=d.count+' archived daily observations · '+d.observedForwardWindows+' observed seven-day proxy windows. No transactions executed.';
  $('limits').textContent=d.limitations.join('\n');
  for(const r of d.records)row('history',[r.day,r.decision.scout.eligible,usd(r.decision.allocatedCents),r.performance.market.riskScore,[r.performance.hold,r.performance.lp,r.performance.rebalance].map(x=>pct(x.returnPct)).join(' / '),pct(r.forward7d.solReturnPct)]);
  const r=d.records[0];if(!r)return;
  $('latest').textContent=['SCOUT: '+r.decision.scout.eligible+' eligible / '+r.decision.scout.candidates+' candidates','SENTINEL: '+usd(r.decision.allocatedCents)+' modelled allocation','VEIL: '+usd(r.decision.veil.lifetimeRemainingAfterCents)+' hypothetical lifetime headroom remaining','Latest market fetch: '+r.market.fetchedAt].join('\n');
  for(const a of r.decision.allocations)row('allocations',[a.name,a.score,usd(a.amountCents)]);
 }catch(e){$('status').textContent=e.message+' — no synthetic history.'}finally{$('refresh').disabled=false}
}
$('refresh').onclick=refresh;refresh();
