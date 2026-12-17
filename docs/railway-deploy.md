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

## Domains

Attached on Railway:

- `stw.arsalandev.studio` → web
- `ws.arsalandev.studio` → realtime

Health: `/api/health` (web), `/health` (realtime). See [release-checklist.md](./release-checklist.md) for secrets Arsalan still must set.

### Schedule preset (worker)

`SCHEDULE_PRESET` on the **worker** service:

| Value | Behavior |
| --- | --- |
| `production` | UTC wall-clock day (vote → shake → reveal) |
| `dev-fast` | ~12 minute compressed day (local / staging only) |

**Production must use `production`.** A leftover `dev-fast` value will cycle rounds too fast for real players.

## Postgres private networking (web + worker)

All app services must reach Postgres on the **Railway private network** (not the public TCP proxy) unless you intentionally use `DATABASE_PUBLIC_URL` with the proxy enabled.

| Var | Notes |
| --- | --- |
| `DATABASE_URL` | Prefer `${{Postgres.DATABASE_URL}}` or `${{Postgres.DATABASE_PRIVATE_URL}}` on **web** and **worker** |
| `DATABASE_PRIVATE_URL` | Optional fallback the apps also read if `DATABASE_URL` is empty |

**If worker logs `ETIMEDOUT` / `ECONNREFUSED` to `:5432` while web migrate succeeds:**

1. Railway → project → **worker** → **Variables**: confirm `DATABASE_URL` is a **reference** to the Postgres plugin private URL (same pattern as web), not a pasted public host, not `localhost`.
2. Railway → **Postgres** service → **Settings** → **Networking**: private network hostname should match what the URL uses (typically `*.railway.internal`).
3. Do **not** point worker at `DATABASE_PUBLIC_URL` unless **TCP Proxy** is enabled on Postgres and you accept public exposure.
4. Redeploy **worker** after fixing the variable (boot now waits for Postgres and re-queues failed `create-round-*` jobs).

No secret values need to be pasted into chat — only confirm the variable is a Railway reference / private host.

## Phase 1 env (web)

| Var | Notes |
| --- | --- |
| `DATABASE_URL` | Ref to Postgres private URL (see above) |
| `REDIS_URL` | `redis://:${{Redis.REDIS_PASSWORD}}@${{Redis.RAILWAY_PRIVATE_DOMAIN}}:6379` (password-only AUTH; no `default` user) |
| `AUTH_SECRET` | Prefer Auth.js v5 name (also keep `NEXTAUTH_SECRET`). Mirror the same value on **realtime** so Socket JWT verify works. |
| `AUTH_URL` | Public web origin |
| `AUTH_GOOGLE_ID` / `AUTH_GOOGLE_SECRET` | Optional until Google OAuth app created |
| `AUTH_RESEND_KEY` / `AUTH_EMAIL_FROM` | Optional until Resend domain verified |
| `ADMIN_BOOTSTRAP_EMAIL` | Seed/promote admin after first migrate |

## Object storage (web) — screenshot proofs

| Var | Notes |
| --- | --- |
| `S3_ENDPOINT` | Optional custom endpoint (Cloudflare R2, MinIO, etc.) |
| `S3_REGION` | AWS region or `auto` for R2 |
| `S3_BUCKET` | **Private** bucket for proof images |
| `S3_ACCESS_KEY_ID` | Access key (Railway secret) |
| `S3_SECRET_ACCESS_KEY` | Secret key (Railway secret) |

Without these, honour/link proofs still work; screenshot presign returns `503 s3_unconfigured`. Run migration `0007_proof_friends_mod` after deploy.

## Migrate on deploy

```bash
pnpm --filter @stw/db migrate
pnpm --filter @stw/db seed
```

Against Railway Postgres (private network from services, or TCP proxy for ops from CI/agents).

## Observability (optional)

Sentry + PostHog are env-gated. Full checklist: [observability.md](./observability.md).

| Var | Service | Purpose |
| --- | --- | --- |
| `SENTRY_DSN` | web, worker, realtime | Error monitoring DSN |
| `NEXT_PUBLIC_SENTRY_DSN` | web | Browser DSN (optional if `SENTRY_DSN` set) |
| `POSTHOG_KEY` / `NEXT_PUBLIC_POSTHOG_KEY` | web | Product analytics project key |
| `POSTHOG_HOST` / `NEXT_PUBLIC_POSTHOG_HOST` | web | e.g. `https://us.i.posthog.com` |

Leave blank until projects exist — SDKs no-op without values.

## Build commands (already on service instances)

- web: `pnpm --filter @stw/shared build && pnpm --filter @stw/web build`
- realtime / worker: shared build + package build
