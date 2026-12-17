# Realtime (Phase 4)

`apps/realtime` — Socket.io + Redis adapter. No planet/R3F (Phase 3).

## Features

- **Socket JWT** — clients fetch `GET /api/realtime/token` (60s HS256, `AUTH_SECRET` / `NEXTAUTH_SECRET`) and pass `auth.token` on connect. Soft-open if the realtime service has no secret yet; hard-require when set.
- **Redis adapter** for multi-instance Socket.io fan-out
- **Presence** — `presence:join` / leave; Redis keys `stw:presence:*`; `presence:update` broadcast
- **1 Hz** `world:snapshot` — online counts by city, tap totals, current round stub, `serverTime`
- **Taps** — client `tap` with `defend` | `support`; server `tap:fanout` + Redis pub/sub `stw:events`
- **Health** — `GET /health` includes `redisOk` + online count

## Client events

| Direction | Event | Payload |
| --- | --- | --- |
| C→S | `presence:join` | `{ userId?, cityId?, handle? }` |
| C→S | `tap` | `{ kind: "defend"\|"support", cityId?, … }` |
| C→S | `client:ping` | heartbeat (extends presence TTL) |
| S→C | `server:hello` | greeting + serverTime (+ `userId` / `guest` after JWT) |
| S→C | `world:snapshot` | `WorldSnapshot` @ 1 Hz |
| S→C | `presence:update` | `{ online, byCity }` |
| S→C | `tap:fanout` | tap payload + `at` |

## Auth

| Piece | Detail |
| --- | --- |
| Mint | `GET /api/realtime/token` on web (guests + signed-in) |
| Alg | HS256, TTL **60s**, audience `stw-realtime` |
| Secret | `AUTH_SECRET` (fallback `NEXTAUTH_SECRET`) — same Auth.js secret, no new env names |
| Client | `createRealtimeSocket()` refreshes token on each (re)connect via Socket.io `auth` callback |

## Env

- `REDIS_URL` (required)
- `PORT` / `REALTIME_PORT` (default 4001)
- `REALTIME_CORS_ORIGIN` (comma-separated; defaults to `AUTH_URL` / localhost web)
- `AUTH_SECRET` / `NEXTAUTH_SECRET` (recommended; enables JWT enforcement)

## Domain

`ws.arsalandev.studio` → this service (Arsalan DNS). Until then use Railway public URL; set `NEXT_PUBLIC_REALTIME_URL` on web.
