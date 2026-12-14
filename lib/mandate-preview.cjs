'use strict';
// Independent browser/server rehearsal of the Rust policy rules. Not on-chain state.
const MAX=1000000000000n,U64=(1n<<64n)-1n;
function number(v,max=MAX){if(typeof v!=='string'||!/^\d{1,20}$/.test(v)||BigInt(v)>max)throw Error('INVALID_INTEGER');return BigInt(v)}
function plan({action,peak,lifetime,expiresSlot,slot,operations}){
 const a=number(action),p=number(peak),l=number(lifetime),exp=number(expiresSlot,U64),now=number(slot,U64);
 if(a===0n||a>p||p>l||exp<=now||!Array.isArray(operations)||operations.length>30)throw Error('INVALID_POLICY');
 let current=0n,cumulative=0n,nonce=0n,paused=false;
 const events=[];
 for(const op of operations){
  let error=null;
  if(!op||!['reserve','release','pause','resume'].includes(op.type))throw Error('INVALID_OPERATION');
  const n=number(op.nonce,U64);
  const amount=['reserve','release'].includes(op.type)?number(op.amount):0n;
  const at=number(op.slot,U64);
  if(at<now)throw Error('INVALID_SLOT');
  if(n!==nonce)error='REPLAY';
  else if(op.type==='reserve'){
   if(op.pool!=='allowed')error='WRONG_POOL';
   else if(paused)error='PAUSED';
   else if(at>=exp)error='EXPIRED';
   else if(amount===0n||amount>a)error='ACTION_LIMIT';
   else if(current+amount>p)error='PEAK_LIMIT';
   else if(cumulative+amount>l)error='LIFETIME_LIMIT';
   else {current+=amount;cumulative+=amount;}
  }else if(op.type==='release'){
   if(op.pool!=='allowed')error='WRONG_POOL';
   else if(amount===0n||amount>current)error='EXCESS_RETURN';
   else current-=amount;
  }else paused=op.type==='pause';
  if(!error)nonce++;
  events.push({type:op.type,accepted:!error,error,current:String(current),cumulative:String(cumulative),nonce:String(nonce),paused});
 }
 return {version:'qkc-mandate-v1',mode:'off-chain-rehearsal',deployed:false,executionEnabled:false,events,current:String(current),cumulative:String(cumulative),remainingLifetime:String(l-cumulative),nonce:String(nonce),paused};
}
module.exports={plan};
