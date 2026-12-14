'use strict';
const {MODEL}=require('./memory.cjs');
function createStore(){
  const url=process.env.QKC_MEMORY_DATABASE_URL;
  if(!url)throw Error('Archive not configured');
  const {neon}=require('@neondatabase/serverless');
  const sql=neon(url,{fetchOptions:{signal:AbortSignal.timeout(12000)}});
  return {
    async get(day){const rows=await sql`SELECT record FROM qkc_memory.runs WHERE run_day=${day}::date AND model_version=${MODEL}`;return rows[0]?.record??null},
    async insert(record){const rows=await sql`INSERT INTO qkc_memory.runs(run_day,model_version,record) VALUES(${record.day}::date,${MODEL},${JSON.stringify(record)}::jsonb) ON CONFLICT (run_day,model_version) DO NOTHING RETURNING run_day`;return rows.length===1},
    async list(){const rows=await sql`SELECT record FROM qkc_memory.runs WHERE model_version=${MODEL} ORDER BY run_day DESC LIMIT 90`;return rows.map(r=>r.record)}
  };
}
module.exports={createStore};
