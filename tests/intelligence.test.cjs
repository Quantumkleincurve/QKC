'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {planAllocation,inspectPool,USDC}=require('../lib/intelligence.cjs');
const address=n=>String(n).repeat(32);
const now=Date.parse('2026-01-01T00:00:00Z');
const pool=(n,token=n,overrides={})=>({address:address(n),name:'Fixture '+n,is_blacklisted:false,
  token_x:{address:address(token),is_verified:true},token_y:{address:USDC,is_verified:true},
  tvl:1_000_000,volume:{'24h':100_000},fees:{'24h':1_000},...overrides});
const plan=(pools,overrides={})=>planAllocation({pools,requestedCents:100000,peakRemainingCents:100000,
  lifetimeRemainingCents:100000,actionCapCents:35000,fetchedAt:new Date(now).toISOString(),now,...overrides});
test('historical score bounded and explainable',()=>{const p=inspectPool(pool(2));assert.equal(p.eligible,true);assert.equal(p.score,Object.values(p.components).reduce((a,b)=>a+b,0));assert.ok(p.score>=0&&p.score<=100)});
test('fail closed on missing, negative, infinite and inconsistent metrics',()=>{for(const p of [pool(2,2,{tvl:undefined}),pool(2,2,{volume:{'24h':-1}}),pool(2,2,{tvl:Infinity}),pool(2,2,{fees:{'24h':200000}})])assert.equal(inspectPool(p).eligible,false)});
test('low activity, unverified tokens and unknown blacklist status rejected',()=>{for(const p of [pool(2,2,{volume:{'24h':1}}),pool(2,2,{token_x:{address:address(2),is_verified:false}}),pool(2,2,{is_blacklisted:undefined})])assert.equal(inspectPool(p).eligible,false)});
test('deterministic ranking independent of candidate order',()=>{const p=[pool(4),pool(2),pool(3)];assert.deepEqual(plan(p),plan([...p].reverse()))});
test('disclosure headroom is a hard budget ceiling',()=>{const p=plan([pool(2),pool(3),pool(4)],{peakRemainingCents:50000,lifetimeRemainingCents:40000});assert.equal(p.eligibleBudgetCents,40000);assert.ok(p.allocatedCents<=40000);assert.equal(p.agents.veil.lifetimeRemainingAfterCents,40000-p.allocatedCents)});
test('individual allocation respects action and pool limits',()=>{const p=plan([pool(2),pool(3),pool(4)],{actionCapCents:12000});assert.ok(p.allocations.every(a=>a.amountCents<=12000&&a.amountCents<=35000));assert.equal(p.allocatedCents,36000)});
test('shared non-USDC token concentration capped across pools',()=>{const p=plan([pool(2,7),pool(3,7),pool(4,7)]);assert.equal(p.allocatedCents,50000);assert.equal(p.agents.sentinel.proposedTokenExposureCents[address(7)],50000)});
test('zero headroom or action cap produces zero allocations',()=>{assert.equal(plan([pool(2)],{lifetimeRemainingCents:0}).allocatedCents,0);assert.equal(plan([pool(2)],{actionCapCents:0}).allocatedCents,0)});
test('duplicate identities rejected, no double allocation',()=>{const p=plan([pool(2),pool(2),pool(3)]);assert.equal(p.agents.scout.rejected,2);assert.equal(p.allocations.length,1)});
test('invalid or stale snapshots fail closed',()=>{assert.throws(()=>plan([pool(2)],{fetchedAt:'bad'}));assert.throws(()=>plan([pool(2)],{now:now+120001}));assert.throws(()=>plan([pool(2)],{now:now-6000}))});
test('reject fractional, negative and unsafe input cents',()=>{for(const n of [0.1,-1,Infinity,100000001])assert.throws(()=>plan([pool(2)],{requestedCents:n}))});
test('capacity cap protects small pools and residual is conserved',()=>{const p=plan([pool(2,2,{tvl:100000})],{requestedCents:10000000,peakRemainingCents:10000000,lifetimeRemainingCents:10000000,actionCapCents:10000000});assert.equal(p.allocatedCents,10000);assert.equal(p.allocatedCents+p.unallocatedCents,p.requestedCents);assert.equal(p.executionEnabled,false)});
