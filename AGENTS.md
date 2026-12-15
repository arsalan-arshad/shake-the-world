# Shake the World — agent guide (Phase 0)

## Product

Open-source web game + PWA. Daily global vote → Shake Hour on real social apps (manual only) → proof → magnitude → 3D planet quake. Full v1 scope — no MVP cut.

## Layout

```text
apps/web        Next.js App Router (UI, REST, auth later)
apps/realtime   Socket.io + Redis adapter
apps/worker     BullMQ jobs (rounds, magnitude, seasons)
packages/db     Drizzle schema + migrations
packages/shared zod, CONFIG, magnitude, round state machine
```

## Rules

- Server-authoritative: votes, proofs, magnitude, fame, orbs
- Harmless online-only tasks; no social bots/credentials/API scraping
- `shake-the-world-context/` is gitignored — never commit the design pack
- MIT license; protect `main` (PR required, no force-push)

## Run (local)

```bash
corepack enable && pnpm install
cp .env.example .env
docker compose up -d
pnpm db:migrate && pnpm db:seed   # meaningful after Phase 1
pnpm dev                          # web :3000, realtime :4001, worker :4002
pnpm check && pnpm build
```

## Domains

- Web: `shake.arsalandev.studio`
- Realtime: `ws.shake.arsalandev.studio`
- Host: Railway (Postgres + Redis + web + realtime + worker)
