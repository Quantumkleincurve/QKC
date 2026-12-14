'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {makeRecord,historyView,captureOnce,dayOf}=require('../lib/memory.cjs');
const {USDC}=require('../lib/intelligence.cjs');
const now=Date.parse('2026-01-10T12:00:00Z'),day=86400,closeTime=Math.floor(now/1000/day)*day-day;
function fixture(at=now,price=100){
 const end=Math.floor(at/1000/day)*day-day;
 return {market:{fetchedAt:new Date(at).toISOString(),pools:[{address:'2'.repeat(32),name:'Synthetic fixture',token_x:{address:'3'.repeat(32),is_verified:true},token_y:{address:USDC,is_verified:true},tvl:1000000,volume:{'24h':100000},fees:{'24h':1000},is_blacklisted:false,privateKey:'must-not-copy',wallet:'must-not-copy'}]},
 candles:Array.from({length:91},(_,i)=>({time:end-(90-i)*day,close:price}))};
}
function store(){const map=new Map();return {get:async d=>map.get(d)||null,insert:async r=>{if(map.has(r.day))return false;map.set(r.day,JSON.parse(JSON.stringify(r)));return true},list:async()=>[...map.values()]}}
test('fixed mandate and source models produce bounded research records',()=>{const r=makeRecord({...fixture(),now});assert.equal(r.mode,'public-research-only');assert.equal(r.executionEnabled,false);assert.equal(r.performance.periods,90);assert.ok(r.decision.allocatedCents<=50000);assert.equal(r.decision.allocatedCents+r.decision.unallocatedCents,100000)});
test('never copies unexpected user or secret fields from upstream',()=>{const s=JSON.stringify(makeRecord({...fixture(),now}));assert.ok(!s.includes('must-not-copy'));assert.ok(!s.includes('privateKey'));assert.ok(!s.includes('wallet'))});
test('stale close fails closed',()=>{const f=fixture();f.candles.pop();assert.throws(()=>makeRecord({...f,now}))});
test('invalid market timestamp rejected',()=>{const f=fixture();f.market.fetchedAt='bad';assert.throws(()=>makeRecord({...f,now}))});
test('one UTC record persists and repeated captures do not reload',async()=>{const db=store();let calls=0;const load=async()=>{calls++;return fixture()};const a=await captureOnce({store:db,load,clock:()=>now});const b=await captureOnce({store:db,load,clock:()=>now});assert.equal(a.inserted,true);assert.equal(b.inserted,false);assert.equal(calls,1);assert.deepEqual(a.record,b.record)});
test('parallel captures cannot overwrite an existing day',async()=>{const db=store();const [a,b]=await Promise.all([captureOnce({store:db,load:async()=>fixture(now,100),clock:()=>now}),captureOnce({store:db,load:async()=>fixture(now,200),clock:()=>now})]);assert.equal(Number(a.inserted)+Number(b.inserted),1);assert.deepEqual(a.record,b.record)});
test('capture crossing UTC day rejects before insert',async()=>{const db=store();let i=0;const later=now+day*1000;await assert.rejects(captureOnce({store:db,load:async()=>fixture(later),clock:()=>i++?later:now}));assert.equal((await db.list()).length,0)});
test('missing seven-day observation is never invented',()=>{const r=makeRecord({...fixture(),now});assert.equal(historyView([r])[0].forward7d.status,'not-observed');assert.equal(historyView([r])[0].forward7d.solReturnPct,null)});
test('seven-day outcome computed only with exact archived close',()=>{const r=makeRecord({...fixture(),now}),later=now+7*day*1000,b=makeRecord({...fixture(later,200),now:later});const x=historyView([b,r])[1].forward7d;assert.equal(x.status,'observed');assert.equal(x.solReturnPct,100);assert.equal(x.holdProxyReturnPct,50);assert.ok(Math.abs(x.lpProxyReturnPct-(Math.sqrt(2)-1)*100)<1e-9)});
test('six or eight days are not substituted for target date',()=>{const r=makeRecord({...fixture(),now});const records=[6,8].map(n=>{const at=now+n*day*1000;return makeRecord({...fixture(at),now:at})});assert.equal(historyView([r,...records])[0].forward7d.status,'not-observed')});
test('invalid clock rejected',()=>assert.throws(()=>dayOf(NaN)));
test('provider failure leaves no fabricated records',async()=>{const db=store();await assert.rejects(captureOnce({store:db,clock:()=>now,load:async()=>{throw Error('offline')}}));assert.equal((await db.list()).length,0)});
