# Data model (Phase 1)

Drizzle schema lives in `packages/db/src/schema/`. Migrations in `packages/db/drizzle/`.

## Auth.js

Tables: `user`, `account`, `session`, `verificationToken`, `authenticator` (Auth.js naming).

STW extensions on `user`: `role` (`player` | `moderator` | `admin`), `handle`, `city_id`, `age_gate_ok`, `orb_balance`, `fame`, `team`, `last_active_at`, `deleted_at` (soft delete).

## Core game

- `cities`, `seasons`, `season_memberships`
- `tasks` (+ four-point checklist; DB check enforces `approved` only when all `chk_*` true and `approved_by` set), `task_proposals`
- `rounds`, `round_options`, `votes` (1/user/round), `swings`, `participations`, `shakes`, `aftershocks`, `proofs`
- Append-only: `orb_ledger`, `fame_events`
- Spotlight / heist / raids / real-world targets + snapshots
- Bosses, slop zones, world dares, avatar items, friends, invites, notifications, push
- `push_subscriptions` (VAPID Web Push endpoints; Phase 12)
- `feature_flags`, `settings`, `banned_keywords`, `reports`, `audit_log`

## Commands

```bash
export DATABASE_URL=...
pnpm db:generate
pnpm db:migrate
pnpm db:seed   # cities, flags, season 1; optional ADMIN_BOOTSTRAP_EMAIL
```
