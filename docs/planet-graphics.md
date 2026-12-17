# Planet graphics (Phase 3)

Client-only world view under `apps/web/src/graphics`.

## Features

- Procedural Earth-like planet (custom GLSL, no large textures)
- Seeded city lights (static list matching DB seed)
- Subtle rotation + orbit controls
- Quality tiers: `high` / `mid` / `low` (Zustand; auto-detect default)
- Lite 2D canvas fallback when WebGL is missing or user picks Lite
- Lite polish (Phase 12): epicenter pulse, slop haze, skin tints, Algorithm orbit ring; respects Settings → Motion
- Pauses / `frameloop="demand"` when `document.visibilityState !== "visible"`
- `epicenterSlug` on the graphics store — Phase 6 `stw:quake` window events map city name → slug

## Quake FX (Phase 6 + polish)

`WorldView` listens via `useQuakeWindowEvent` (`apps/web/src/lib/quake-fx.ts`) and calls `triggerQuake` on the graphics store.

| Effect | Implementation |
| --- | --- |
| Seismic waves + cracks | Planet GLSL uniforms `uQuakeAmp` / `uQuakeAge` / `uEpicenter` |
| Camera shake + epicenter focus | `EpicenterFocus` in `PlanetScene` |
| Bloom / aberration / vignette spike | `ImpactFx` postprocessing |
| Atmosphere flare | Orange rim during quake |
| Lite rings | Expanding stroke rings on 2D fallback |

Payload contract is `QuakeFxPayload` in `@stw/shared`.

## Big Bang cinematic

`/big-bang` uses an R3F `BigBangCanvas` (instanced shards + bloom) driven by the shared `bigBangTimeline` / `survivesTimeline` progress.
