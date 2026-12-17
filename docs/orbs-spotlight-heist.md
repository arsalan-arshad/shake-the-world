# Orbs, Main Character, Spotlight Heist (Phase 7)

Domains: `stw.arsalandev.studio` (web), `ws.arsalandev.studio` (realtime).

## Attention orbs

Append-only `orb_ledger` + `user.orb_balance` updated in the same transaction (`@stw/db` `applyOrbDelta` / `creditOrbsOnce`).

| Reason | Delta | When |
| --- | --- | --- |
| `daily_login` | +5 | First `GET /api/me/orbs` per UTC day |
| `streak_bonus` | +5/+15/+30/+50 | Login streak milestones at 3 / 7 / 14 / 28 days |
| `vote` | +2 | First vote in a round |
| `proof` | +8 | First proof in a round |
| `swing` | −N | Last 30 min of voting; weight = √N |
| `fan_wall` | −1 | Cheer on active spotlight |
| `heist_entry` | −5 | Start Star Catcher |
| `heist_win` | +25 | Server-validated steal |
| `mc_bonus` | +15 | Awarded Main Character on reveal |

## Streaks & missions UI

`/orbs` — balance, login streak + milestones, daily missions (check-in / vote / proof / aftershock), and recent ledger. `GET /api/me/orbs` returns `streak` + `missions` alongside the ledger.

## Swings

`POST /api/rounds/:id/swing` `{ optionId, orbs }` — only in swing window before shake. Updates `swings` + `round_options.swing_weight`.

## Main Character

On worker transition → `reveal`, `awardMainCharacter`:

1. Top swinger (orbs spent) on winning option  
2. Else winning task `createdBy`  
3. Else first `did_it` participation  

Creates 24h `spotlights` row and publishes `spotlight.awarded` on `stw:events`.

## Fan wall

`GET/POST /api/spotlight` — kill switch `fan_wall`. Rate limit per hour; costs orbs.

## Spotlight Heist (Star Catcher)

Kill switch `heist`.

1. `POST /api/heists` — pay entry, get `seed`  
2. Client plays 30s; stars from `generateStars(seed)`  
3. `PUT /api/heists` `{ heistId, seed, events }` — **server replays** via `replayStarCatcher`  
4. Score ≥ `CONFIG.heist.winThreshold` → steal spotlight  

UI: `/spotlight`

## Migration

`packages/db/drizzle/0001_phase7_heist_cols.sql` adds `challenger_user_id`, `seed`, `score` on `heists`.
