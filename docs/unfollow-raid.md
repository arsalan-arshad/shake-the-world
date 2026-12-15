# Unfollow Raid + Counter Shake (Phase 9)

Manual real-world side of Heroes vs Villains. Domains: `stw.arsalandev.studio` / `ws.arsalandev.studio`.

## Rules

- Targets are **admin-approved celebs/brands only** (`approved` + `status=active`).
- **Takedown** sets `status=takedown` and clears approval — never appears again.
- **14-day cooldown** after a target is injected into a round.
- Players act by hand via **public deep links**. No bots, scrapes, social passwords/tokens, or platform APIs with user credentials.
- Kill switch: feature flag `raids.real_world`.

## Flow

1. Admin adds/approves targets at `/admin/targets` (optional counter-target pair).
2. Villains `POST /api/real-world/nominate` (orb cost) until distinct-nominator threshold.
3. Worker injects an Unfollow Raid option into the next daily round (`tasks.pool=raid`) and opens `raids.kind=real_world` + `raid_rounds`.
4. Shake Hour shows side-specific instructions (Villains unfollow; Heroes Counter Shake follow).
5. Admin enters public follower counts (`baseline` / `t60` / `t120`).
6. Compute scores sides → impact `I = 0.5·T + 0.3·D + 0.2·Q`, epicenter from winning team, Fame bonus.

## APIs / UI

| Surface | Role |
| --- | --- |
| `GET /api/real-world` | Eligible targets, open raid, live Δ |
| `POST /api/real-world/nominate` | Villain nomination |
| `/raid` | Player nominate + open raid |
| `/admin/targets` | Approve, takedown, cooldown, snapshots, trend tier, kill switch |
| `/shake` | Side instructions when winner is a raid task |
| `/reveal` | Live Δ + disclaimer |

Disclaimer copy: **Follower deltas are indicative, not proof of attribution.**

## Migration

`packages/db/drizzle/0003_phase9_real_world.sql`

## Config

`CONFIG.realWorld` in `packages/shared` — see `docs/decisions.md` for pack-silent choices.
