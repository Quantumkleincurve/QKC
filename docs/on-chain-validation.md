# Build 042 — On-chain validation and confidential execution gates

The host runtime crate tests the actual Build 041 program in Solana ProgramTest, including system-program CPI initialization and rollback of a synthetic SOL transfer paired with a failed reservation (and the reverse ordering). These tests demonstrate atomic transaction failure, not mandatory enforcement of external transfers. No changes to custody or the existing Rust policy ABI.

CI separately compiles SBF and runs the same integration suite with the compiled program. Inspect GitHub Actions for actual results. Run `cargo test --manifest-path programs/mandate-runtime/Cargo.toml -- --nocapture`. Build SBF with the pinned Agave release in the workflow. Only the .so file may be published as an artifact; never upload generated program keypairs.

The read-only /api/validation endpoint probes the fixed public devnet RPC, verifies full genesis hash, health and finalized slot. No deployed program or settlement is inferred. /validation.html links to CI and the existing read-only reserve lab.

## Devnet deployment gate
Require successful compiled SBF tests, a dedicated devnet-only payer with test SOL, and an operator-controlled program/upgrade authority stored outside Git. Check the full devnet genesis hash before deployment. Use a compatible Solana CLI, deploy the reviewed .so with explicit devnet URL and the operator's locally managed keypairs, then verify program executable status and exercise the ABI on devnet. No public devnet deployment is automated or claimed by this build.

## Confidential integration
Helius Privacy Rings supports devnet and mainnet. The existing browser prover and read-only balance lab are retained. Connecting reservations to real confidential settlement requires a reviewed protocol-specific atomic instruction or policy circuit, binding asset, amount, authority, nonce, destination and settlement outcome without leaking confidential values. A public reservation counter and a successful transaction signature do not establish this. No deposit, withdrawal, remote proof submission or trade is enabled. Do not use with funds. Independent audit and funded test-wallet validation remain mandatory.
