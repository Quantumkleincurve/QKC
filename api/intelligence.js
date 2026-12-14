'use strict';
const {route,pools,fail}=require('../lib/data');
const {planAllocation}=require('../lib/intelligence.cjs');
function amount(query,name,fallback){
  const v=query?.[name];
  if(v===undefined)return fallback;
  if(typeof v!=='string'||!/^\d{1,7}(?:\.\d{1,2})?$/.test(v))fail(400,'Invalid USD amount: '+name);
  const [w,f='']=v.split('.');
  const n=Number(w)*100+Number(f.padEnd(2,'0'));
  if(!Number.isSafeInteger(n)||n>100_000_000)fail(400,'Amount exceeds research limit');
  return n;
}
module.exports=route('GET','no-store',async req=>{
  const requestedCents=amount(req.query,'budget',100000);
  const peakRemainingCents=amount(req.query,'peak',100000);
  const lifetimeRemainingCents=amount(req.query,'lifetime',100000);
  const actionCapCents=amount(req.query,'action',35000);
  const [liquid,active]=await Promise.all([pools('','tvl:desc'),pools('','volume_24h:desc')]);
  const merged=new Map();
  for(const p of [...liquid.data,...active.data]) if(!merged.has(p.address))merged.set(p.address,p);
  const fetchedAt=new Date(Math.min(Date.parse(liquid.fetchedAt),Date.parse(active.fetchedAt))).toISOString();
  const plan=planAllocation({pools:[...merged.values()],requestedCents,peakRemainingCents,lifetimeRemainingCents,actionCapCents,fetchedAt});
  return {...plan,source:'Meteora DLMM Data API; QKC first-party scoring and allocation',
    limitations:['Sample of TVL and volume-ranked pools, not full market coverage',
      'Historical fee and volume observations are not expected returns',
      'User-entered disclosure headroom is hypothetical; not verified on-chain',
      'Concentration caps apply to this proposed allocation only; existing holdings are not included',
      'Token verification is a provider flag, not a safety guarantee']};
});
