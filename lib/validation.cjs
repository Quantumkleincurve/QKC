'use strict';
// Fail-closed readiness; public RPC probes cannot certify confidential execution.
const DEVNET='EtWTRABZaYq6iMfeYKouRu166VU2xqa1wcaWoxPkrZBG';
function evaluate({genesis,slot,health}){
 const networkVerified=genesis===DEVNET&&Number.isSafeInteger(slot)&&slot>=0&&health==='ok';
 return {version:'qkc-validation-v1',network:'devnet',networkVerified,slot:networkVerified?slot:null,
 mandateDeployed:false,confidentialSettlementVerified:false,executionEnabled:false,
 gates:{devnetConnectivity:networkVerified,mandateDeployment:false,atomicConfidentialBinding:false,localBrowserProof:false,independentReview:false}};
}
async function probe(fetcher=fetch){
 async function call(method,params=[]){
 const r=await fetcher('https://api.devnet.solana.com',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({jsonrpc:'2.0',id:1,method,params}),redirect:'error',signal:AbortSignal.timeout(10000)});
 if(!r.ok)throw Error('RPC unavailable');const d=await r.json();if(d.error||!Object.hasOwn(d,'result'))throw Error('RPC rejected');return d.result;
 }
 const [genesis,slot,health]=await Promise.all([call('getGenesisHash'),call('getSlot',[{commitment:'finalized'}]),call('getHealth')]);
 return evaluate({genesis,slot,health});
}
module.exports={DEVNET,evaluate,probe};
