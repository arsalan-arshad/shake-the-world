# Observability (Sentry + PostHog)

Env-gated. Without DSNs / keys the SDKs are no-ops — safe for local and CI.

## Railway env vars

Arsalan adds values in the Railway dashboard; agents do not invent secrets.

### Sentry — error monitoring

| Var | Service(s) | Notes |
| --- | --- | --- |
| `SENTRY_DSN` | **web**, **worker**, **realtime** | Server / Node / Edge DSN. On web also used as a client fallback via `next.config` env mapping. |
| `NEXT_PUBLIC_SENTRY_DSN` | **web** | Browser DSN (optional if `SENTRY_DSN` is set — build maps it into `NEXT_PUBLIC_SENTRY_DSN`). |
| `SENTRY_ENVIRONMENT` | web / worker / realtime | Optional tag (defaults to `NODE_ENV`). |
| `SENTRY_TRACES_SAMPLE_RATE` | web / worker / realtime | Optional; default `0.1` (web) / `0.05` (worker & realtime). |
| `SENTRY_ORG` | **web** (build) | Optional; only needed with source-map upload. |
| `SENTRY_PROJECT` | **web** (build) | Optional; only needed with source-map upload. |
| `SENTRY_AUTH_TOKEN` | **web** (build) | Optional. When unset, source-map upload is disabled so builds stay green. |

Web surfaces: client (`sentry.client.config.ts`), Node server (`sentry.server.config.ts`), Edge (`sentry.edge.config.ts`), `instrumentation.ts` `onRequestError`, and `global-error.tsx`. Session Replay is off by default.

Worker / realtime: `@sentry/node` init at boot; fatal catch reports then exits.

### PostHog — product analytics (web only)

| Var | Service(s) | Notes |
| --- | --- | --- |
| `POSTHOG_KEY` | **web** | Project API key. Mapped into `NEXT_PUBLIC_POSTHOG_KEY` at build time. |
| `NEXT_PUBLIC_POSTHOG_KEY` | **web** | Same key; either name works on Railway. |
| `POSTHOG_HOST` | **web** | e.g. `https://us.i.posthog.com` or `https://eu.i.posthog.com`. Defaults to US cloud. |
| `NEXT_PUBLIC_POSTHOG_HOST` | **web** | Same host; either name works. |

Tracked (no emails / names in payloads):

- `$pageview` on App Router navigations
- `game_vote` — successful vote
- `game_shake` — “I did it”
- `game_proof` — proof accepted (`kind`, `late`)
- `game_sign_in` — Google / magic-link button click (`provider`)

Authenticated players are `identify`’d with Auth.js user id only. Players can opt out under **Settings → Product analytics** (local preference).

## Local

Leave the vars blank in `.env` (see `.env.example`). `pnpm check` / `pnpm --filter @stw/web build` must succeed with empty DSNs.
