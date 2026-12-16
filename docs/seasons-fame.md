# Seasons + Heroes vs Villains / Fame (Phase 8)

Domains: `stw.arsalandev.studio` / `ws.arsalandev.studio`.

## Seasons

- `seasons` row (28 days, seeded Season 1). Status: `active` | `overtime` | `ended`.
- `POST /api/season` `{ team: "hero" | "villain" }` — one membership per season (`season_memberships` unique).
- `GET /api/season` — teams, leaderboard, me, open raid summary.

## Fame ledger

Append-only `fame_events` + `user.fame` + membership fame via `applyFameDelta` / `creditFameOnce`.

| Reason | Δ | When |
| --- | --- | --- |
| vote | +1 | First vote / round |
| proof | +3 | First proof / round |
| mc_bonus | +5 | Main Character on reveal |
| heist_win | +8 | Spotlight steal |
| raid_act | +1 | Each in-game raid action |
| raid_win | +10 | Settled raid winners |

## In-game fame raids (not real-world)

Kind `fame` on `raids`. Villains **attack**; Heroes **defend** / **boost**.

- `GET/POST /api/raids` — view or open a 2h window
- `POST /api/raids/:id/act` `{ kind }` — costs orbs, writes `raid_actions`, +fame
- Worker on reveal: open raid if none; settle expired raids (higher meter → `winner_team` + raid_win fame)

Real-world Unfollow Raid remains Phase 9 (`raids.real_world` flag).

## Fade Away

- Ghost when fame ≤ 0 or inactive 72h (`user.is_ghost`); worker marks at settle.
- Ghosts blocked from fame-raid acts and fan wall; shakes still allowed.
- Friend revive / self-revive (orbs) on `/friends` — see [proof-friends-moderation.md](./proof-friends-moderation.md).

## UI

`/season` — join team, meters, act buttons, leaderboard.
`/friends` — invites, friend requests, ghost revive.

## Migration

`packages/db/drizzle/0002_phase8_seasons_fame.sql` (+ `0007_proof_friends_mod` for ghost/trust columns)
