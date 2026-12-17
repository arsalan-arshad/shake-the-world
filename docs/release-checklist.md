# Release checklist (Phase 13 gate)

Live targets (already attached on Railway):

| Surface | URL |
| --- | --- |
| Web | https://stw.arsalandev.studio |
| Realtime | https://ws.arsalandev.studio |
| Web health | https://stw.arsalandev.studio/api/health |
| Realtime health | https://ws.arsalandev.studio/health |
| Railway project | https://railway.com/project/463856f9-7be0-4fbf-81ff-87cbff86522b |

## Must set before calling production “live”

### Worker — schedule clock

| Var | Service | Required value |
| --- | --- | --- |
| `SCHEDULE_PRESET` | **worker** | `production` |

Leave `dev-fast` only for intentional compressed-day testing. Production days use UTC wall-clock in `CONFIG.schedule.production`.

### Auth (web) — email needs Resend + DB adapter (Node only)

| Var | Service | Notes |
| --- | --- | --- |
| `AUTH_GOOGLE_ID` | web | Google OAuth client id |
| `AUTH_GOOGLE_SECRET` | web | Google OAuth client secret |
| `AUTH_RESEND_KEY` | web | Resend API key for magic link |
| `AUTH_EMAIL_FROM` | web | Must match a **verified domain** in the Resend dashboard (e.g. `noreply@stw.arsalandev.studio`) |
| `DATABASE_URL` | web | Required for Auth.js Resend (verification tokens via Drizzle adapter) |

If `/api/health` shows `getUserByEmailOk: true` but magic-link sign-in still returns `Configuration`, the Auth.js adapter is fine — check **Resend → Domains** (DNS for `stw.arsalandev.studio`) and that `AUTH_EMAIL_FROM` uses that domain. No secret paste needed.

`AUTH_SECRET` / `NEXTAUTH_SECRET` / `AUTH_URL` are already set on web. Mirror `AUTH_SECRET` onto **realtime** so Socket JWT enforcement is hard-on (soft-open until then).

Email (Resend) is wired only in the Node Auth.js config with a Drizzle adapter — not in Edge middleware config (avoids `MissingAdapter`).

### Web Push (optional until you want notifications)

| Var | Service | Notes |
| --- | --- | --- |
| `VAPID_PUBLIC_KEY` | web + worker | `npx web-push generate-vapid-keys` |
| `VAPID_PRIVATE_KEY` | worker (and web if send-from-web) | Keep private |
| `NEXT_PUBLIC_VAPID_PUBLIC_KEY` | web | Same as public key (client subscribe) |
| `VAPID_SUBJECT` | worker | Optional `mailto:…` |

### Observability (optional — leave blank until ready)

| Var | Service | Notes |
| --- | --- | --- |
| `SENTRY_DSN` | web, worker, realtime | Server/Node DSN |
| `NEXT_PUBLIC_SENTRY_DSN` | web | Optional if `SENTRY_DSN` already set |
| `POSTHOG_KEY` or `NEXT_PUBLIC_POSTHOG_KEY` | web | PostHog project API key |
| `POSTHOG_HOST` or `NEXT_PUBLIC_POSTHOG_HOST` | web | `https://us.i.posthog.com` or EU host |

See [observability.md](./observability.md).

### Already wired

- Domains: `stw.arsalandev.studio` → web, `ws.arsalandev.studio` → realtime
- `DATABASE_URL`, `REDIS_URL` on web/worker/realtime
- `NEXT_PUBLIC_REALTIME_URL=https://ws.arsalandev.studio`
- `ADMIN_BOOTSTRAP_EMAIL` on web
- Feature-flag kill switches in `/admin` (`raids.real_world`, `heist`, `fan_wall`, `uploads`, `push`)
- Object storage for screenshots: `S3_ENDPOINT` (optional), `S3_REGION`, `S3_BUCKET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY` on **web**
- After migrate `0007_proof_friends_mod`: verify `/admin/moderation`, `/friends`, `/propose`

## Pre-flight probes

```bash
curl -sS https://stw.arsalandev.studio/api/health
curl -sS https://ws.arsalandev.studio/health
curl -sSI https://stw.arsalandev.studio/ | rg -i 'x-frame-options|strict-transport|x-content-type'
curl -sS -o /dev/null -w '%{http_code}\n' https://stw.arsalandev.studio/settings
curl -sS -o /dev/null -w '%{http_code}\n' https://stw.arsalandev.studio/api/og/shake
```

## Harden shipped in this gate

- Security headers on all web responses
- Redis fixed-window rate limits on write APIs (`CONFIG.rateLimit`)
- Admin feature-flag toggles + audit log
- Minimal GitHub Actions CI (shared tests, `pnpm check`, social-creds scan, web build)
