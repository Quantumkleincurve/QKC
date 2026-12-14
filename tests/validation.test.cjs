'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {DEVNET,evaluate,probe}=require('../lib/validation.cjs');
test('full devnet genesis and health required',()=>{assert.equal(evaluate({genesis:DEVNET,slot:42,health:'ok'}).networkVerified,true);for(const x of [{genesis:'mainnet',slot:42,health:'ok'},{genesis:DEVNET,slot:-1,health:'ok'},{genesis:DEVNET,slot:42,health:'behind'}])assert.equal(evaluate(x).networkVerified,false)});
test('successful connectivity never enables settlement',()=>{const r=evaluate({genesis:DEVNET,slot:42,health:'ok'});assert.equal(r.mandateDeployed,false);assert.equal(r.confidentialSettlementVerified,false);assert.equal(r.executionEnabled,false)});
test('RPC fixed to devnet and read-only methods',async()=>{const seen=[];const r=await probe(async(url,opts)=>{assert.equal(url,'https://api.devnet.solana.com');const b=JSON.parse(opts.body);seen.push(b.method);return {ok:true,json:async()=>({result:{getGenesisHash:DEVNET,getSlot:42,getHealth:'ok'}[b.method]})}});assert.equal(r.networkVerified,true);assert.deepEqual(seen.sort(),['getGenesisHash','getHealth','getSlot'])});
test('upstream error rejected',async()=>assert.rejects(probe(async()=>({ok:true,json:async()=>({error:{code:-1}})}))));
