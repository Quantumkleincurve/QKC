'use strict';
const $=id=>document.getElementById(id);
const usd=n=>(n/100).toLocaleString('en-US',{style:'currency',currency:'USD'});
$('run').onclick=async()=>{
  $('run').disabled=true;$('rows').replaceChildren();$('exposure').textContent='';$('status').textContent='Reading public market data and applying QKC constraints…';
  try{
    const q=new URLSearchParams();
    for(const id of ['budget','peak','lifetime','action']){const v=$(id).value.trim();if(!/^\d{1,7}(?:\.\d{1,2})?$/.test(v))throw Error('Enter non-negative USD amounts with up to two decimals');q.set(id,v)}
    const r=await fetch('/api/intelligence?'+q,{cache:'no-store',signal:AbortSignal.timeout(30000)}),d=await r.json();
    if(!r.ok||d.mode!=='research-only'||d.executionEnabled!==false)throw Error(d.error||'Research unavailable');
    $('status').textContent=['SCOUT: '+d.agents.scout.eligible+' eligible / '+d.agents.scout.candidates+' candidates',
      'SENTINEL: '+usd(d.allocatedCents)+' proposed; '+usd(d.unallocatedCents)+' unallocated',
      'VEIL: '+usd(d.agents.veil.lifetimeRemainingAfterCents)+' remaining hypothetical lifetime allowance',
      'Snapshot: '+d.fetchedAt,'No trade submitted.'].join('\n');
    for(const p of d.allocations){const tr=document.createElement('tr');for(const v of [p.name,p.score,p.components.liquidity+' / '+p.components.fees+' / '+p.components.activity,usd(p.amountCents)]){const td=document.createElement('td');td.textContent=v;tr.append(td)}$('rows').append(tr)}
    $('exposure').textContent='Rejected candidate records: '+d.rejected.length+'\n'+d.limitations.join('\n');
  }catch(e){$('status').textContent=e.message+' — no sample data substituted.'}finally{$('run').disabled=false}
};