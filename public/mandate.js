'use strict';
const $=id=>document.getElementById(id);
$('scenario').addEventListener('submit',async e=>{
 e.preventDefault();$('run').disabled=true;$('events').replaceChildren();$('status').textContent='Running off-chain policy rehearsal…';
 try{
 const q=new URLSearchParams();for(const k of ['action','peak','lifetime']){const v=$(k).value.trim();if(!/^\d{1,13}$/.test(v))throw Error('Enter integer units');q.set(k,v)}
 const r=await fetch('/api/mandate?'+q,{cache:'no-store',signal:AbortSignal.timeout(15000)}),d=await r.json();
 if(!r.ok||d.mode!=='off-chain-rehearsal'||d.deployed!==false||d.executionEnabled!==false)throw Error(d.error||'Rehearsal unavailable');
 for(const x of d.events){const tr=document.createElement('tr');for(const v of [x.type,x.accepted?'ACCEPTED':x.error,x.current,x.cumulative,x.nonce]){const td=document.createElement('td');td.textContent=v;tr.append(td)}$('events').append(tr)}
 $('status').textContent='Remaining lifetime: '+d.remainingLifetime+' nominal units. No transaction created.\n'+d.limitations.join('\n');
 }catch(e){$('status').textContent=e.message}finally{$('run').disabled=false}
});
