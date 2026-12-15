# Shake the World

Vote together, shake the real internet, and watch the planet quake.

Open-source web game + installable PWA. **MIT** licensed.

## Status

**Phase 2 — round engine.** BullMQ daily state machine + `/api/rounds/current` + vote API. Auth/admin from Phase 1.

## Monorepo

| Path | Role |
| --- | --- |
| `apps/web` | Next.js App Router |
| `apps/realtime` | Socket.io realtime service |
| `apps/worker` | BullMQ worker |
| `packages/db` | Drizzle + Postgres |
| `packages/shared` | Shared CONFIG, zod schemas, magnitude |

## Quick start

```bash
corepack enable
pnpm install
cp .env.example .env
docker compose up -d          # local Postgres 16 + Redis 7
pnpm --filter @stw/shared build
pnpm dev                      # web :3000, realtime :4001, worker :4002
```

Production targets Railway. Domains: [shake.arsalandev.studio](https://shake.arsalandev.studio) (web) and `ws.shake.arsalandev.studio` (realtime).

See [AGENTS.md](./AGENTS.md), [docs/round-engine.md](./docs/round-engine.md), and [docs/railway-deploy.md](./docs/railway-deploy.md).

## License

[MIT](./LICENSE) © 2026 Arsalan Arshad
