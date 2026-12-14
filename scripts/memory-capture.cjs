'use strict';
const {createStore}=require('../lib/memory-store.cjs');
const {captureOnce,loadObservations}=require('../lib/memory.cjs');
(async()=>{const r=await captureOnce({store:createStore(),load:loadObservations});console.log('Public research capture:',r.record.day,r.inserted?'inserted':'already archived')})().catch(()=>{console.error('Research capture failed; no credentials or provider errors logged');process.exitCode=1});
