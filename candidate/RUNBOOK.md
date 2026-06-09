# Blockchain Node — Operations Runbook

## Prerequisites

- Node.js 18+ (20 recommended)
- Docker and Docker Compose (optional, for containerized runs)

## Local development (without Docker)

```bash
npm install
npm run lint
npm test
npm run dev
```

The node listens on:

| Variable | Default | Description |
|----------|---------|-------------|
| `PORT` | 3001 | HTTP API |
| `P2P_PORT` | 6001 | WebSocket P2P |
| `DIFFICULTY` | 2 | Initial mining difficulty |
| `PEER_HOST` | — | Optional upstream peer hostname |
| `PEER_PORT` | — | Optional upstream peer P2P port |

### Smoke test

```bash
curl http://localhost:3001/wallet
curl -X POST http://localhost:3001/mine
curl http://localhost:3001/blocks
curl "http://localhost:3001/balance"
```

## Docker — single node

```bash
docker build -t blockchain-node .
docker run --rm -p 3001:3001 -p 6001:6001 blockchain-node
```

Run the test stage only (CI-equivalent):

```bash
docker build --target test .
```

## Docker Compose — two-node network

```bash
docker compose up --build
```

| Service | API | P2P |
|---------|-----|-----|
| node1 | http://localhost:3001 | ws://localhost:6001 |
| node2 | http://localhost:3002 | ws://localhost:6002 |

`node2` connects to `node1` automatically. Mine on node1 and verify node2 catches up:

```bash
curl -X POST http://localhost:3001/mine
curl http://localhost:3002/chain/length
```

Stop:

```bash
docker compose down
```

## CI pipeline

GitHub Actions workflow (`.github/workflows/ci.yml`):

1. `npm ci`
2. `npm run lint`
3. `npm test`
4. `docker build --target test .`
5. `docker build --target runtime .`

## Troubleshooting

| Symptom | Likely cause | Action |
|---------|--------------|--------|
| `npm test` fails on P2P | Stale WebSocket handles | Re-run; ensure no orphaned node processes |
| Compose `node2` unhealthy | `node1` not ready | Wait for `node1` healthcheck; check logs with `docker compose logs node1` |
| Mining slow | High `DIFFICULTY` | Lower `DIFFICULTY` for local dev (e.g. `1`) |
| Peer not syncing | Wrong `PEER_HOST` | In Docker use service name `node1`; locally use `127.0.0.1` |

## Production notes (out of scope for demo)

- Place TLS termination at a reverse proxy or ingress controller.
- Back chain JSON to object storage or a managed database via `saveChain` / `loadChain`.
- Run multiple replicas behind a load balancer only for read-heavy API traffic; mining and P2P require single-writer semantics per node identity.
- Monitor `/chain/length`, process memory, and P2P connection count.
