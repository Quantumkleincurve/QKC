# API routes

Server-side Vercel functions. Provider credentials are read from environment variables, never from browser configuration.

| Route | Responsibility |
|---|---|
| /api/network, /api/live, /api/rpc | Solana network and read/simulation requests |
| /api/markets, /api/pool-state, /api/sdk-state | Meteora market and pool reads |
| /api/provider-status, /api/helius-status | Provider connectivity diagnostics |
| /api/trade-quote, /api/swap-prepare | Jupiter quotes and unsigned preparation |
| /api/execution | Limited swap pilot and public signature reconciliation |
| /api/ring-status, /api/ring-index | Privacy Rings diagnostics and read-only indexer access |

The execution pilot is gated. Do not enable broadcasting before funded-wallet validation. No remote proof submission is supported by the reserve indexer.
