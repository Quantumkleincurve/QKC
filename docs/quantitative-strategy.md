# Build 039: Quantitative Strategy & Risk Engine

Independent JavaScript research models in `lib/strategy.cjs`. No SDK or transaction construction. The historical adapter requests Kraken public SOL/USD daily OHLC data and drops the current incomplete candle. It requires a consecutive window ending on the previous UTC day. A missing or stale dataset fails closed. The API accepts 7–180 daily return intervals (days+1 completed closes).

## Models

Let B be initial USD capital and r=P/P0. Passive equal-weight hold is B(1+r)/2; a no-fee full-range constant-product liquidity proxy is B sqrt(r). Relative divergence loss against passive hold is 2 sqrt(r)/(1+r)-1. This is NOT a Meteora DLMM bin-level backtest.

The periodic rebalancer targets 50% SOL and 50% USD at every Nth daily close. With rate c and pretrade target difference d, trade notional is d/(1+c/2) for buys and d/(1-c/2) for sells, accounting for cost on traded notional. No future data is consulted. Initial entry/exit costs excluded.

Daily log-return sample volatility is annualised by sqrt(365). Maximum drawdown is computed from the running peak. Market risk score is capped at 100 and combines half annualised volatility percentage plus drawdown percentage; this is a heuristic, not calibrated probability. Stress scenarios apply instantaneous +/-15%, 30%, 50% SOL shocks to the original allocation.

## Run

`npm run test:strategy`

`GET /api/strategy?days=90&budget=1000&interval=7&cost=30`

UI: `/strategy.html`. Uses completed daily market observations if the source is available; no simulated prices substituted. No wallet, no persistence, no automated trading.

## Limitations

No historical bin liquidity, position-specific fees, intraday execution, price impact, depeg, taxes or gas. The three models are benchmarks, not validated profitable strategies. Build 038 disclosure constraints remain separate; Build 039 does not enforce an on-chain mandate or track actual private capital. Persistent agent state is deferred.
