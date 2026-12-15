# Railway deploy

## Project

- Dashboard: https://railway.com/project/463856f9-7be0-4fbf-81ff-87cbff86522b
- Name: `shake-the-world` · Environment: `production`
- Services: `web`, `realtime`, `worker`, `Postgres` (+ volume + TCP proxy for ops), `Redis` (+ volume)

### Redis start command

Image `redis:7-alpine` must expand the password via shell (literal `${REDIS_PASSWORD}` breaks AUTH):

```bash
sh -c 'exec redis-server --requirepass "$REDIS_PASSWORD" --appendonly yes --dir /data'
```

## Domains (Arsalan / DNS — do not block app work)

Target:

- `stw.arsalandev.studio` → web
- `ws.arsalandev.studio` → realtime

When DNS is ready: attach custom domains on Railway service settings, set `AUTH_URL` / `NEXTAUTH_URL` / `PUBLIC_*` accordingly. Until then, use Railway-provided `*.up.railway.app` service domains.

## Phase 1 env (web)

| Var | Notes |
| --- | --- |
| `DATABASE_URL` | Ref to Postgres private URL |
| `REDIS_URL` | `redis://:${{Redis.REDIS_PASSWORD}}@${{Redis.RAILWAY_PRIVATE_DOMAIN}}:6379` (password-only AUTH; no `default` user) |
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
