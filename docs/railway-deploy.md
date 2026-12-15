# Railway deploy (Phase 0 scaffold)

## Project

- Dashboard: https://railway.com/project/463856f9-7be0-4fbf-81ff-87cbff86522b
- Name: `shake-the-world`
- Environment: `production`
- Services: `web`, `realtime`, `worker`, `Postgres` (16 SSL image + volume), `Redis` (volume)
- Domains (wire in Phase 13 / DNS):
  - `shake.arsalandev.studio` → web
  - `ws.shake.arsalandev.studio` → realtime

App services are connected to GitHub `arsalan-arshad/shake-the-world` on `main`. Deploy after merge. Build/start/healthcheck commands are set on each service instance (Nixpacks). Note: Railway is migrating config-as-code (`railway.toml`) → Infrastructure as Code (`.railway/railway.ts`); instance settings are already applied via API for Phase 0.

## Local data (not Railway)

```bash
docker compose up -d   # Postgres 16 + Redis 7 on localhost
```

Cloud agents do **not** use Docker Desktop. Production data plane is Railway Postgres + Redis.

## Env vars (minimum)

| Service   | Required |
| --------- | -------- |
| web       | `DATABASE_URL`, `REDIS_URL`, `NEXTAUTH_SECRET`, `NEXTAUTH_URL`, `NEXT_PUBLIC_REALTIME_URL` |
| realtime  | `REDIS_URL`, `REALTIME_CORS_ORIGIN` |
| worker    | `DATABASE_URL`, `REDIS_URL` |

Phase 0 wired Railway variable references from Postgres/Redis private domains into the app services. First successful DB boot may still need a dashboard check of generated connection strings.

## Build

Monorepo root install + filtered builds:

- web: `pnpm --filter @stw/shared build && pnpm --filter @stw/web build`
- realtime: `pnpm --filter @stw/shared build && pnpm --filter @stw/realtime build`
- worker: `pnpm --filter @stw/shared build && pnpm --filter @stw/worker build`
