# Trading engine

Built into `dist/execution/` by the execution Vite configuration.

The pilot prepares SOL/USDC orders, displays minimum output and fees, and requests wallet approval only when execution policy permits it. A public transaction signature is journalled in browser-local storage before submission. Unknown outcomes must be reconciled against that signature; do not automatically retry.

The initial pilot is limited to 0.1 SOL or 10 USDC. Mainnet broadcasting remains disabled pending funded-wallet validation. No confidential reserve is used.
