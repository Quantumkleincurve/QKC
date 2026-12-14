'use strict';
const {probe}=require('../lib/validation.cjs');
module.exports=async(req,res)=>{
 res.setHeader('Cache-Control','no-store');
 if(req.method!=='GET')return res.status(405).json({error:'Read-only diagnostic'});
 try{const r=await probe();return res.status(r.networkVerified?200:503).json({...r,checkedAt:new Date().toISOString(),limitations:['Devnet connectivity only; not a deployment receipt','No confidential settlement or trade authorised','Runtime CI results are separate']})}
 catch{return res.status(503).json({network:'devnet',networkVerified:false,mandateDeployed:false,confidentialSettlementVerified:false,executionEnabled:false,error:'Devnet RPC unavailable'})}
};
