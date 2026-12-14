# Confidential reserve lab

The official SPR SDK and browser prover are bundled into `dist/reserve/`. The checked-in fixture is public synthetic proof input, not a user wallet or private balance.

The lab requests local key derivation only after an explicit test-wallet consent and proof test. The derivation signature is secret material. Never export it, log it or persist it. Indexer lookup metadata may be visible to infrastructure operators.

Deposits, withdrawals, registration and broadcasting are disabled. Live browser proof and wallet balance retrieval require validation.
