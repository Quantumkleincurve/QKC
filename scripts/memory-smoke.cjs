'use strict';
// Only the isolated preview integration environment opts into this live test.
if(process.env.QKC_MEMORY_SMOKE!=='1'||process.env.VERCEL_ENV!=='preview'){console.log('QKC live archive smoke skipped');process.exit(0)}
const assert=require('node:assert/strict');
const {createStore}=require('../lib/memory-store.cjs');
const {captureOnce,loadObservations}=require('../lib/memory.cjs');
(async()=>{
  const store=createStore();
  const first=await captureOnce({store,load:loadObservations});
  const second=await captureOnce({store,load:async()=>{throw Error('Duplicate capture must not fetch')}});
  assert.equal(second.inserted,false);assert.deepEqual(first.record,second.record);
  const rows=await createStore().list();assert.equal(rows.filter(r=>r.day===first.record.day).length,1);
  assert.deepEqual(rows.find(r=>r.day===first.record.day),first.record);
  console.log('QKC database read/write, cross-connection read-back and duplicate prevention passed');
})().catch(()=>{console.error('QKC database integration smoke failed (details suppressed)');process.exitCode=1});
