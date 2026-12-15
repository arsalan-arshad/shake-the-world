# Realtime (Phase 4)

`apps/realtime` — Socket.io + Redis adapter. No planet/R3F (Phase 3).

## Features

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
| S→C | `server:hello` | greeting + serverTime |
| S→C | `world:snapshot` | `WorldSnapshot` @ 1 Hz |
| S→C | `presence:update` | `{ online, byCity }` |
| S→C | `tap:fanout` | tap payload + `at` |

## Env

- `REDIS_URL` (required)
- `PORT` / `REALTIME_PORT` (default 4001)
- `REALTIME_CORS_ORIGIN` (comma-separated; defaults to `AUTH_URL` / localhost web)

## Domain

`ws.shake.arsalandev.studio` → this service (Arsalan DNS). Until then use Railway public URL; set `NEXT_PUBLIC_REALTIME_URL` on web.
