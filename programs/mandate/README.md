# QKC Mandate Program v0.1

Native Rust Solana program (source prototype; no deployed program ID). A canonical PDA per authority stores immutable per-action, peak, lifetime, expiry and single-pool policy, plus current and cumulative nominal reservation amounts, monotonic nonce and pause flag. Only the authority signer can mutate its mandate. The pool key is a policy identifier, not proof of a verified pool. Units are nominal integers, not token balances or USD.

## ABI (all integers little-endian u64)
- 0 initialize, 65 bytes: opcode, pool[32], action, peak, lifetime, expiry slot. Accounts: writable signer/payer, writable PDA, system program.
- 1 reserve, 49 bytes: opcode, expected nonce, amount, pool[32]. Accounts: signer, writable PDA.
- 2 release, same format: owner declares reservation released; cumulative usage never decreases.
- 3 pause/unpause, 10 bytes: opcode, expected nonce, flag (0 or 1).
- PDA seeds: UTF-8 qkc-mandate-v1, authority public key, canonical bump; account size 129 bytes.
- No close, upgrade, authority transfer, or limit-change instruction. Account rent remains locked in this prototype.

Run cargo test --manifest-path programs/mandate/Cargo.toml. Build SBF separately using a compatible Solana CLI: cargo build-sbf --manifest-path programs/mandate/Cargo.toml. No deploy script or wallet key is committed.

## Security boundaries
The contract only controls its own policy state. It cannot restrict transfers or external Jupiter/Meteora transactions, attest returned funds, verify pool ownership, encrypt data, or prove reserve movements. An authority can declare a release without moving capital. State is public. No SPL token CPI or vault custody; the only lamport movement is account rent at initialization. Do not use to secure real funds. Native unit tests are not a runtime integration test. Devnet deployment, SBF verification, adversarial runtime tests, review of immutable parameters and future execution binding are outstanding.
