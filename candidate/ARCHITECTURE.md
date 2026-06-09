# Architecture — Senior DevOps Engineer Submission

## Application overview

This repository implements a UTXO-based proof-of-work blockchain node in Node.js. A running node exposes an HTTP API (`src/api/server.js`) for wallets, transactions, and mining, and a WebSocket P2P layer (`src/network/P2PServer.js`) for chain synchronization. State can be persisted to JSON via `src/storage/persistence.js`.

Transactions flow from wallet creation through mining and chain validation:

1. A wallet signs a transfer against available UTXOs.
2. The API or P2P layer submits the transaction to the mempool.
3. Mining bundles mempool transactions with a coinbase reward into a new block.
4. Proof-of-work is performed against the configured difficulty.
5. The block is appended, UTXOs are updated, and the chain is broadcast to peers.

Peers adopt the longest valid chain using `Blockchain.replaceChain`, which rebuilds the UTXO set from scratch before accepting a fork.

## DevOps and delivery design

The delivery pipeline treats **tests as the contract**. The multi-stage `Dockerfile` runs `npm test` in a dedicated `test` stage before producing a minimal `runtime` image with production dependencies only. GitHub Actions runs lint and unit/integration tests on every pull request, then verifies the Docker build.

`docker-compose.yml` models a two-node local network: `node1` is the bootstrap peer; `node2` joins via `PEER_HOST` / `PEER_PORT`. Health checks hit `GET /chain/length` so dependent services start only after the API is live.

## Security and operational trade-offs

- The runtime image runs as the non-root `node` user and exposes only API/P2P ports.
- No secrets are baked into the image; configuration is environment-driven (`PORT`, `P2P_PORT`, `DIFFICULTY`, `PEER_*`).
- Chain data in compose uses named volumes (`node1-data`, `node2-data`) as placeholders for persistent storage in real deployments.
- This is a teaching/demo blockchain: there is no TLS termination, rate limiting, or authenticated admin API in scope. Production hardening would add an ingress controller, mTLS between peers, and secrets management for any future key material.

## CI/CD summary

| Stage | Command | Purpose |
|-------|---------|---------|
| Lint | `npm run lint` | Static analysis on `src/` and tests |
| Test | `npm test` | 89 automated tests (unit, integration, API, P2P, storage) |
| Docker test | `docker build --target test .` | Reproducible test execution in container |
| Docker runtime | `docker build --target runtime .` | Production-like artifact |
