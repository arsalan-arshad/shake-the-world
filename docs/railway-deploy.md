# Railway deploy

## Project

- Dashboard: https://railway.com/project/463856f9-7be0-4fbf-81ff-87cbff86522b
- Name: `shake-the-world` · Environment: `production`
- Services: `web`, `realtime`, `worker`, `Postgres` (+ volume + TCP proxy for ops), `Redis` (+ volume)

## Domains (Arsalan / DNS — do not block app work)

Target:

- `shake.arsalandev.studio` → web
- `ws.shake.arsalandev.studio` → realtime

When DNS is ready: attach custom domains on Railway service settings, set `AUTH_URL` / `NEXTAUTH_URL` / `PUBLIC_*` accordingly. Until then, use Railway-provided `*.up.railway.app` service domains.

## Phase 1 env (web)

| Var | Notes |
| --- | --- |
| `DATABASE_URL` | Ref to Postgres private URL |
| `REDIS_URL` | Ref to Redis |
| `AUTH_SECRET` | Prefer Auth.js v5 name (also keep `NEXTAUTH_SECRET`) |
| `AUTH_URL` | Public web origin |
| `AUTH_GOOGLE_ID` / `AUTH_GOOGLE_SECRET` | Optional until Google OAuth app created |
| `AUTH_RESEND_KEY` / `AUTH_EMAIL_FROM` | Optional until Resend domain verified |
| `ADMIN_BOOTSTRAP_EMAIL` | Seed/promote admin after first migrate |

## Migrate on deploy

```bash
pnpm --filter @stw/db migrate
pnpm --filter @stw/db seed
```

Against Railway Postgres (private network from services, or TCP proxy for ops from CI/agents).

## Build commands (already on service instances)

- web: `pnpm --filter @stw/shared build && pnpm --filter @stw/web build`
- realtime / worker: shared build + package build
