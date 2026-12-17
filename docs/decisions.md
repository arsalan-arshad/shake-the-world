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

## Phase 10 — Algorithm boss + World Dares

- **Boss HP:** `baseHp=1000`, `+200` per season week index. Week key = ISO `YYYY-Www`.
- **Damage:** `floor(M · 50 · (0.15 + 0.85·I))` — frozen in `BOSS_DAMAGE_TEST_VECTORS`.
- **Escape:** active boss with HP &gt; 0 when a new week starts → `escaped` + slop on top `slopCityCount` cities (−20% orb earn, `slopDurationDays=7`). Defeating the boss clears active slop.
- **World Dares:** inject at most once / 7 days (skipped if a real-world raid injects that round); goal = 10 did-it participants when the dare option wins; skin 24h; collectible grant once per `(dare_run, user)` via unique index.
- **Graphics:** slop + skins via planet uniforms only; Algorithm = instanced spikes + HP bar (no large assets).

## Phase 11 — Mega Shake / Big Bang

- **Day index:** Mega when `season.dayIndex >= 28` or `status=overtime`.
- **Stress B:** `min(3.0, unreleasedEnergy + overtimeAttempts×0.25)` with unreleased = `min(1.5, meanMagnitude×0.15)`.
- **Big Bang:** `M ≥ 9.0` → rollover txn (archive season, 25% orb carry, fame→0, delete not needed for memberships, one relic per Mega participant, new season + planet seed). Idempotent via `season_rollovers.from_season_id` unique.
- **Survive:** `M < 9` → `overtime` + `megaAttempts++` (no new season).
- **Cinematic:** 20s deterministic timeline, skippable; low tier uses 24 shards.

## Phase 12 — Share cards / PWA / Push / Lite

- **OG cards:** `GET /api/og/[kind]` via `next/og` at **1080×1920**; kinds `shake | big-bang | relic | revive | profile`. Handle only when `?private=1` (Settings → private share cards).
- **PWA:** `@serwist/next` + `serwist`; NetworkOnly for `/api/*` and WebSocket hosts; offline fallback `/offline` (+ `/~offline` precache alias). Maskable 192/512 icons. Soft `beforeinstallprompt`.
- **Push:** VAPID (`VAPID_PUBLIC_KEY` / `VAPID_PRIVATE_KEY` / `NEXT_PUBLIC_VAPID_PUBLIC_KEY`). Worker fans out on shake start, reveal, new fame raid, and settle ghost warning (fame ≤ 0). Feature flag `push`.
- **Settings:** localStorage `stw:settings` (sound, motion, forceLite, sharePrivate, notifications) + soft-delete `POST /api/me/delete`.
- **Account delete:** soft-delete only (clear email/handle/sessions/push); hard purge deferred to Phase 13 retention.

## Proof uploads / Fade Away / moderation (GDD gap close)

- **S3:** Screenshots require `storageKey` from presigned PUT; bucket stays private; env `S3_*` on web (see `docs/proof-friends-moderation.md`).
- **Fade Away:** Ghost at fame ≤ 0 or 72h inactive (`user.is_ghost`); settle job marks ghosts; ghosts blocked from fame raid acts + fan wall; friend revive + orb self-revive.
- **Invites:** Orb rewards for creator/redeemer; weekly creator cap via `invite_redemptions.week_key`.
- **Trust:** `user.trust_score` starts at 0.2; spot-check reject and user reports adjust it.
- **Moderation:** `/admin/moderation` queues for spot-check, reports, proposals, banned keywords. Proposal approve → draft task (checklist still required).
- Still deferred from full Phase 13 canvas: load test, hard proof retention purge (legal pages shipped in #18). Sentry + PostHog wired env-gated — see `docs/observability.md`.

## Remaining GDD polish (no launch secrets)

- **Reveal empty-round:** `/api/rounds/latest/reveal` must not query uuid with `"latest"` (was live 500); client shows empty vs waiting states.
- **History / leaderboards:** `/history`, `/history/[id]`, `/leaderboards` (cities / teams / players / history tabs).
- **Onboarding / profile:** handle + city picker + rules checkbox; `/vote` redirects incomplete profiles to `/onboarding`.
- **Socket JWT:** `GET /api/realtime/token` mints 60s HS256 with `AUTH_SECRET` / `NEXTAUTH_SECRET` (audience `stw-realtime`); realtime verifies when secret is set, soft-open otherwise.
- **Orbs UI:** `/orbs` streaks + daily missions; `streak_bonus` milestones in CONFIG.
- **Quake / Big Bang FX:** planet shader seismic rings + camera/bloom spike; Big Bang R3F shatter canvas.
- Still deferred / ops-blocked: load test, hard retention purge, production schedule + Auth/S3/VAPID secrets on Railway (mirror `AUTH_SECRET` onto realtime when ready). Sentry/PostHog DSNs keys optional until Arsalan creates projects.

## Phase 13 — Harden + release gate (scoped)

Full canvas Phase 13 (Sentry, load test, retention purge, legal pages) was partially deferred; moderation queues shipped in the gap-close above. This gate also ships:

- **Security headers** via `next.config` (HSTS, frame deny, nosniff, referrer, permissions, COOP). No strict CSP yet (Three.js / next/og friction).
- **Rate limits:** Redis fixed-window (`CONFIG.rateLimit`) on write APIs; allow-through if Redis down.
- **Feature flags:** admin home toggles all flags with audit log.
- **CI:** `.github/workflows/ci.yml` — shared test, monorepo check, social-creds scan, web build.
- **Release doc:** `docs/release-checklist.md` lists Arsalan secrets (`SCHEDULE_PRESET=production`, Google/Resend, VAPID).
