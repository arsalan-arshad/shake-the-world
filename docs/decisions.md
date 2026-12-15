# Decisions

Short log of choices made when design pack docs were silent or unavailable.

## Phase 9 — Unfollow Raid / Counter Shake

- **Nomination cost:** `CONFIG.realWorld.nominationOrbCost = 5` (villains only).
- **Threshold:** `3` distinct villains must nominate the same approved target before the option is injected into the next daily round.
- **Counter target:** optional `counter_target_id` on the primary target; Heroes follow that public account when set, otherwise Counter Shake follows the primary (net rise favors Heroes).
- **Scoring:** Villain score = max(0, baseline − final) on primary; Hero score = rise on counter (or primary). Larger move wins; `D = |move| / delta_target` capped at 1. Impact `I = 0.5·T + 0.3·D + 0.2·Q`.
- **Snapshots:** admin-entered public counts only (`baseline` / `t60` / `t120`). No social credentials, bots, or platform APIs with user tokens.
- **Kill switch:** `raids.real_world` — when off, nominations and injection are blocked immediately; open raid rounds cancel on next compute if still flagged off.
- **Fame:** winning team members who participated get `CONFIG.realWorld.fameWinBonus` (12).
