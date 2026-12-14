'use strict';
const {createHash,timingSafeEqual}=require('node:crypto');
const {createStore}=require('../lib/memory-store.cjs');
const {MODEL,historyView,captureOnce,loadObservations}=require('../lib/memory.cjs');
const digest=s=>createHash('sha256').update(s).digest();
module.exports=async(req,res)=>{
  res.setHeader('Cache-Control','no-store');res.setHeader('X-Content-Type-Options','nosniff');
  if(req.method!=='GET'&&req.method!=='POST'){res.setHeader('Allow','GET, POST');return res.status(405).json({error:'Method not allowed'})}
  if(req.method==='POST'){
    const key=process.env.QKC_MEMORY_CAPTURE_SECRET,auth=req.headers.authorization;
    if(!key||typeof auth!=='string'||auth.length>512||!timingSafeEqual(digest(auth),digest('Bearer '+key)))return res.status(403).json({error:'Capture requires operator authorisation'});
    if(req.body&&Object.keys(req.body).length)return res.status(400).json({error:'No capture parameters accepted'});
  }
  if(!process.env.QKC_MEMORY_DATABASE_URL)return res.status(503).json({error:'Archive not configured',executionEnabled:false});
  try{
    const store=createStore();
    if(req.method==='POST'){
      const r=await captureOnce({store,load:loadObservations});
      return res.status(r.inserted?201:200).json({version:MODEL,inserted:r.inserted,day:r.record.day,executionEnabled:false});
    }
    const records=historyView(await store.list());
    return res.status(200).json({version:MODEL,mode:'public-research-only',executionEnabled:false,
      count:records.length,observedForwardWindows:records.filter(r=>r.forward7d.status==='observed').length,records,
      limitations:['Fixed public scenario; no user wallet data or private balances','Archived historical 90-day benchmark results overlap; not cumulative realised performance','Seven-day proxy outcomes require exact later archived closes; missing outcomes remain unobserved','No bin-level DLMM P&L, autonomous trading, model training or cryptographic privacy claim']});
  }catch{return res.status(503).json({error:'Research archive unavailable; no synthetic history substituted',executionEnabled:false})}
};
