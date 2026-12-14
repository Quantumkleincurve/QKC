-- Apply with the database owner, never the runtime role.
CREATE SCHEMA IF NOT EXISTS qkc_memory;
CREATE TABLE IF NOT EXISTS qkc_memory.runs (
  run_day date NOT NULL,
  model_version text NOT NULL CHECK (model_version = 'qkc-memory-v1'),
  captured_at timestamptz NOT NULL DEFAULT now(),
  record jsonb NOT NULL CHECK (jsonb_typeof(record)='object' AND octet_length(record::text)<=65536),
  PRIMARY KEY (run_day, model_version)
);
CREATE INDEX IF NOT EXISTS qkc_memory_runs_recent ON qkc_memory.runs (run_day DESC);
-- Provision a restricted login separately; grant only USAGE, SELECT and INSERT.
-- Do not grant UPDATE, DELETE, TRUNCATE, ownership or schema CREATE.
