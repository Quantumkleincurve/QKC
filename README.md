# Quantum Klein Curve (QKC)

Privacy-aware capital management on Solana. Build 042 research source (production release status is tracked separately).

Official site: https://quantumkleincurve.space

## Architecture
- Public terminal, live market feeds and Meteora DLMM workbench.
- Jupiter SOL/USDC swap preparation, unsigned simulation and transaction-status recovery.
- Experimental read-only Helius Privacy Rings reserve lab with browser proving and local derivation.
- Build-time synthetic cryptographic checks and server SDK bundling.

## Development
Use Node.js 24 and npm. Run `npm install` and `npm run build` (the build runs offline synthetic checks and produces `dist/`). To run API routes locally, use the Vercel development environment. Configure provider credentials separately in Vercel's sensitive environment variables; never commit actual values or wallet keys.

## Release safety
Mainnet swap broadcasting is disabled by default. Keep `QKC_ENABLE_MAINNET_SWAPS` false until browser and funded-wallet testing and security review are complete. Confidential deposits and withdrawals remain disabled. Public swaps are visible on-chain. Browser proof generation and confidential balance sync have not completed live-wallet validation. Synthetic test results are not an audit.

This repository contains a source snapshot, not deployment secrets or a copy of user data. Third-party library notices remain intact.

## Source guide

- [API routes](api/README.md)
- [Trading engine](execution-src/README.md)
- [Shared server libraries](lib/README.md)
- [Terminal assets](public/README.md)
- [Confidential reserve lab](reserve-src/README.md)

## Validation references

- [Execution build checks](https://quantumkleincurve.space/execution-build-check.json)
- [Reserve build checks](https://quantumkleincurve.space/reserve-build-check.json)

These reports describe build-time checks, not live-wallet validation or an independent audit.

## Terminal JavaScript

The browser logic is split into readable first-party scripts in `public/js/`: `ledger.js` (simulation and policy), `agents.js` (local rule-based agents), `portfolio.js` (public portfolio reads), and `markets.js` (live infrastructure). They load in order as classic scripts to preserve shared state and existing behavior. Styling lives in `public/css/terminal.css`. Run `npm run test:terminal` for offline syntax and ledger regression tests. These do not exercise a real wallet or a live browser.

## First-party Agent Intelligence Engine

[Architecture and scoring specification](docs/agent-intelligence.md) · [Allocation engine](lib/intelligence.cjs) · [Regression tests](tests/intelligence.test.cjs).

QKC independently evaluates public market observations, ranks eligible pools, applies bounded capital-allocation constraints and computes hypothetical disclosure headroom. The module is research-only and has no signing or broadcasting capability. It does not claim a custom on-chain program or machine learning. Run `npm run test:intelligence`.

## Quantitative Strategy & Risk Engine

[Model specification](docs/quantitative-strategy.md) · [Independent strategy engine](lib/strategy.cjs) · [Regression tests](tests/strategy.test.cjs).

Historical SOL/USD replay, full-range constant-product proxy, passive hold and periodic rebalancing benchmarks, daily volatility, drawdown and stress scenarios. No DLMM bin-level performance claim. Run `npm run test:strategy`. No execution.

## Persistent Agent Intelligence

[Architecture and operating guide](docs/persistent-agent-intelligence.md) · [Schema](db/040-agent-memory.sql) · [Research archive](lib/memory.cjs) · [Regression tests](tests/memory.test.cjs).

Database-backed append-only public research observations with daily idempotency, historical benchmark metrics and exact seven-day forward proxy comparisons. No private wallet data, realised P&L or autonomous trading. Run `npm run test:memory`. Capture requires operator authorisation; no scheduler is configured by default.

## On-Chain Mandate Program

[Independent Rust source](programs/mandate/) · [Security boundaries](docs/on-chain-mandate.md) · [Rehearsal tests](tests/mandate.test.cjs). A source prototype for nominal reservation accounting in program-owned state, with signer/PDA verification, immutable action/peak/lifetime constraints, expiry, replay protection and pause. No deployed program ID, custody, external trade enforcement or mainnet execution. Run `cargo test --manifest-path programs/mandate/Cargo.toml` and `npm run test:mandate`.

## On-chain validation

[Runtime integration tests](programs/mandate-runtime/) · [Validation and confidential execution gates](docs/on-chain-validation.md). Solana bank-runtime tests and a separate SBF CI workflow, read-only devnet network diagnostics and explicit release gates. No public program deployment or confidential settlement is claimed.
