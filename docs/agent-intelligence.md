# QKC Agent Intelligence Engine — Build 038 research module

## What is first-party?

`lib/intelligence.cjs` is a pure JavaScript engine with no provider SDK dependencies. Meteora supplies public observations; the QKC engine supplies filtering, bounded scoring, deterministic ranking, integer-cent allocation, concentration constraints and disclosure budget accounting. This is a heuristic research planner, not a new on-chain protocol, an ML model, or a claim of novel cryptography.

### SCOUT — eligibility and score

Require explicit non-blacklisted status, both provider verification flags, valid pool/token identifiers, at least $100k TVL and $10k 24-hour volume. Reject missing/invalid metrics and extreme fee density above 100 basis points of TVL. Score combines up to 25 liquidity points (logarithmic TVL), 45 historical fee density points, and 30 turnover points. Equal scores are sorted by address. Scores are not expected returns.

### SENTINEL — bounded capital proposal

Apply an integer-cent budget, a user-set action cap, 35% maximum per pool, 50% maximum per non-USDC token, and 0.1% of TVL capacity cap per pool. Greedy allocation in score order; unallocated residual remains unassigned. This counts the full proposed amount against each non-USDC token as a conservative proxy. USDC is exempt from token concentration only; the pool and overall caps still apply. Existing holdings are not included. The greedy heuristic does not claim optimality.

### VEIL — exposure headroom

The proposed aggregate cannot exceed requested capital, remaining peak exposure or remaining lifetime disclosure allowance. These are user-supplied scenario limits, not verified private balances. Both allowances decrease by the amount proposed. The engine does not hide any wallet addresses or produce a proof.

## Run

`node --test tests/intelligence.test.cjs`

Vercel endpoint: `GET /api/intelligence?budget=1000&peak=1000&lifetime=1000&action=350`. The endpoint samples public pools by TVL and volume; no wallet required. The UI is `/intelligence.html`. Provider retrieval time is not proof that each upstream metric is current. No funds can move through this module.

## Limitations

No volatility, impermanent loss, price impact, execution fee modelling, wallet-aware positions, or automated trades. No performance guarantee. Existing wallet execution and privacy labs retain their own release gates. The code has not undergone an independent security audit.

## Next milestones

Historical replay with real timestamped datasets, verified existing-position exposure, risk-adjusted estimates with uncertainty, audited on-chain mandate enforcement only if required. A custom program must be separately designed, reviewed and tested before deployment.
