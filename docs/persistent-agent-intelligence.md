# Build 040 — Persistent Agent Intelligence

A database-backed public research journal, not personal agent memory or an autonomous trading system.

## Design
One immutable observation per UTC date and model version. A trusted operator capture retrieves public Meteora market data and Kraken completed daily candles, applies the existing Build 038 allocation engine and Build 039 benchmark, and inserts the normalized result. Database primary key and INSERT ON CONFLICT DO NOTHING protect concurrent and repeated captures. The server reads the stored record after insertion. Runtime role has SELECT and INSERT, not update/delete/truncate; database administrators still control the database. No raw upstream bodies, wallet addresses of users, private balances, derivation signatures, keys, or user inputs are stored. Public pool/token addresses are retained as research identifiers.

## Performance
The fixed scenario uses $1,000 requested, $600 peak headroom, $500 lifetime headroom and $200 action cap. Historical benchmark uses a separate $1,000 50/50 model, 90 days and seven-day rebalance with 30 bps assumed cost. These scenarios are not linked to actual funds. Overlapping returns are not aggregated. A forward seven-day SOL/USD proxy is calculated only if the exact later daily capture exists. Missing windows remain unobserved. No claim of realised P&L, strategy profitability, adaptive model training or actual confidential capital enforcement.

## Provisioning
Apply db/040-agent-memory.sql on an isolated database branch as owner. Create a scoped login with USAGE on qkc_memory and SELECT/INSERT on qkc_memory.runs. Never use the owner in Vercel. Set QKC_MEMORY_DATABASE_URL and QKC_MEMORY_CAPTURE_SECRET as server-only sensitive variables. Never put their values in Git. Optional QKC_MEMORY_SMOKE=1 on an isolated preview opts into a real idempotent capture during build; leave unset in production.

## Operations
GET /api/memory is a read-only, latest-90-record public archive. POST /api/memory requires Authorization: Bearer <operator secret>, accepts no parameters, and records at most one fixed research observation per UTC day. Alternatively run npm run memory:capture with server-only environment configured. No automatic scheduler is configured in this preview. Use an authorised scheduled operator after production database provisioning if continuous daily observations are desired. Database or data provider failure is reported rather than fabricated. Run npm run test:memory for offline tests.

The UI is /memory.html. All financial execution gates in existing modules remain unchanged.
