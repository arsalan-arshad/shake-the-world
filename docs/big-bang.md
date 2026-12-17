# Mega Shake + Big Bang (Phase 11)

## Mega Shake

- Scheduled on season day ≥ 28 (or while `overtime`).
- Winning task pool `mega`; magnitude uses stress bonus **B**.
- Overtime attempts each add **+0.25** to B (cap **3.0**).

## Big Bang

- Threshold **M ≥ 9.0**.
- Cinematic ~20s (crack → shatter → flash → shockwave → fade → new planet), skippable; “survives” variant if below threshold. UI: R3F shatter stage on `/big-bang` (deterministic timeline from `@stw/shared`).
- Rollover (single txn, re-run safe): archive season, carry **25%** orbs, reset fame, grant one relic per Mega participant, new season + `planet_seed`.

## Surfaces

| Path | Role |
| --- | --- |
| `/big-bang` | Status + cinematic |
| `/relics` | Select / view relics |
| `/season/archive` | Ended seasons + rollovers |
| `GET /api/big-bang` | State |
| `GET/POST /api/relics` | Inventory + select |
| `GET /api/season/archive` | Archive JSON |

## Migration

`packages/db/drizzle/0005_phase11_big_bang.sql`

## Config

`CONFIG.mega`, `CONFIG.bigBang`, `CONFIG.seasons.orbCarryFraction`, `CONFIG.relics` — see `docs/decisions.md`.
