'use strict';
const {plan}=require('../lib/mandate-preview.cjs');
module.exports=(req,res)=>{
 res.setHeader('Cache-Control','no-store');
 if(req.method!=='GET')return res.status(405).json({error:'Read-only rehearsal; GET required'});
 try{
 const action=req.query?.action??'200',peak=req.query?.peak??'600',lifetime=req.query?.lifetime??'1000';
 const operations=[
 {type:'reserve',amount:action,nonce:'0',slot:'101',pool:'allowed'},
 {type:'reserve',amount:action,nonce:'0',slot:'102',pool:'allowed'},
 {type:'pause',nonce:'1',slot:'103'},
 {type:'reserve',amount:'1',nonce:'2',slot:'104',pool:'allowed'},
 {type:'release',amount:action,nonce:'2',slot:'105',pool:'allowed'},
 {type:'resume',nonce:'3',slot:'106'},
 {type:'reserve',amount:'1',nonce:'4',slot:'200',pool:'allowed'}];
 return res.status(200).json({...plan({action,peak,lifetime,expiresSlot:'200',slot:'100',operations}),
 limitations:['Nominal units only; no wallet or assets','JavaScript rehearsal, not a deployed contract','External protocol transactions are not bound to the policy']});
 }catch{return res.status(400).json({error:'Invalid mandate limits; require 0 < action <= peak <= lifetime <= 1000000000000'})}
};
