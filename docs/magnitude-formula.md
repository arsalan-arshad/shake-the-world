# Magnitude formula (Phase 6)

Single source of truth: `packages/shared/src/magnitude.ts` + `CONFIG.magnitude`.

## Formula

```
M = clamp(0.5 + 0.8·log10(P_eff) + 2.7·I + B, 1.0, 9.9)
```

| Symbol | Meaning |
| --- | --- |
| `P_eff` | Trust-weighted effective participants (sum of proof `trustWeight`; late already half-weighted at submit) |
| `I` | Real-world impact score in `[0, 1]` — normal tasks stay `0` until trend wiring; **raid tasks** use `0.5·T + 0.3·D + 0.2·Q` (Phase 9) |
| `D` | Normalised follower delta for Unfollow Raid / Counter Shake (`|Δ| / delta_target`, capped at 1) |
| `B` | Stress bonus — Mega Shake only (`computeStressBonus`); overtime +0.25 each, cap 3.0 |

## Anchors

- ~1k effective people ≈ **M2.9**
- ~1M + strong impact (`I=1`) ≈ **M8.0**
- Hard cap **M9.9** / floor **M1.0**

Frozen vectors live in `MAGNITUDE_TEST_VECTORS` — run `pnpm --filter @stw/shared test`.

## Compute job

Worker transition into `compute`:

1. Sum proof trust weights → `pEff` (fallback: participation count).
2. Epicenter = city with highest trust-weighted proofs.
3. Persist `rounds.magnitude` / `title` / `epicenterCityId` and insert `shakes` row.
4. Title via `quakeTitle(M, cityName)` → `M3.2 — Karachi`.

## Reveal FX hooks

On transition to `reveal`, worker publishes `quake.reveal` on `stw:events` with `QuakeFxPayload` (`buildQuakeFx`). Realtime fans out `quake:reveal`. Web:

- `GET /api/rounds/:id/reveal` — JSON payload (also `?latest=1` for most recent revealed/settled)
- `/reveal` — public reveal UI; dispatches `stw:quake` window event for Phase 3 R3F
- `useQuakeFx` / `dispatchQuakeFx` in `apps/web/src/lib/quake-fx.ts`

## Intensity bands (display only)

| M | Intensity |
| --- | --- |
| &lt; 3 | tremor |
| &lt; 4.5 | light |
| &lt; 6 | moderate |
| &lt; 7.5 | strong |
| &lt; 9 | major |
| ≥ 9 | great |
