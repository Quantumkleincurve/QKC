# Shared server libraries

- `data.js`: shared network, market and RPC helpers.
- `execution.cjs`: transaction inspection, order-ticket integrity and public signature state classification.
- `sdk-server.cjs`: generated Node SDK bundle, excluded from Git and rebuilt by `sdk-bundle.cjs`.

Keep secrets server-side. The execution helpers validate transaction structure and signatures; they do not independently constitute a security audit.
