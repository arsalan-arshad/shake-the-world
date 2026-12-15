# The Algorithm + World Dares (Phase 10)

## Boss

- Spawned per ISO week (`ensureWeeklyBoss` on round create).
- Damaged on compute: `bossDamageFromShake({ magnitude, impact })`.
- Survives week → slop zones (−20% orb earn in affected cities).
- Defeated → clears active slop.

APIs: `GET /api/boss` · UI: `/boss`

## World Dares

- Catalog + avatar collectibles seeded by worker.
- Injected into daily vote ≤ once / 7 days (`tasks.pool=dare`).
- Goal met → planet skin 24h + once-per-participant grant (`dare_grants`).

APIs: `GET /api/dares`, `GET/POST /api/inventory` · UI: `/inventory`

## Graphics

Uniforms `uSlopMask`, `uSkinMode` on the planet shader; orbiting `AlgorithmBoss` instanced mesh. No new texture packs.

## Migration

`packages/db/drizzle/0004_phase10_boss_dares.sql`

## Config

`CONFIG.boss` / `CONFIG.dares` — see `docs/decisions.md`.
