# Shake the World

Vote together, shake the real internet, and watch the planet quake.

Open-source web game + installable PWA. **MIT** licensed.

## Status

**Phase 1 — data / auth / admin.** Drizzle schema + migrations on Railway Postgres, Auth.js (Google + Resend), gated `/admin` task checklist.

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

See [AGENTS.md](./AGENTS.md) and [docs/railway-deploy.md](./docs/railway-deploy.md).

## License

[MIT](./LICENSE) © 2026 Arsalan Arshad
