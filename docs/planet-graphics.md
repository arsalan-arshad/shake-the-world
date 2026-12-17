# Planet graphics (Phase 3 + deep FX)

Client-only world view under `apps/web/src/graphics`.

## Features

- Procedural Earth-like planet (custom GLSL, no large textures)
- Fresnel atmosphere shell (cyan→violet additive; orange flare on quake)
- Day/night terminator, ocean specular, clustered night-side city glow in the shader
- Instanced city-light quads (additive) matching DB seed cities
- Hemisphere + dual directional lighting on void `#04050D`
- Subtle rotation + orbit controls
- Quality tiers: `high` / `mid` / `low` (Zustand; auto-detect default)
- Lite 2D canvas fallback when WebGL is missing or user picks Lite
- Lite polish: epicenter pulse, slop haze, skin tints, Algorithm orbit ring; respects Settings → Motion
- Pauses / `frameloop="demand"` when `document.visibilityState !== "visible"`
- `epicenterSlug` on the graphics store — `stw:quake` window events map city name → slug

## Quake FX

`WorldView` listens via `useQuakeWindowEvent` (`apps/web/src/lib/quake-fx.ts`) and calls `triggerQuake` on the graphics store.

| Effect | Implementation |
| --- | --- |
| Seismic waves + secondary ripple | Planet GLSL uniforms `uQuakeAmp` / `uQuakeAge` / `uEpicenter` |
| Voronoi epicenter cracks | Fragment Voronoi edge mask + magma emissive |
| Camera shake + epicenter focus | `EpicenterFocus` in `PlanetScene` |
| Bloom / aberration / vignette / noise | `ImpactFx` postprocessing (tiered) |
| Atmosphere flare | Rim shifts orange during quake |
| City light boost | Epicenter quad scales + hot mix |
| Lite rings | Expanding stroke rings on 2D fallback |

Payload contract is `QuakeFxPayload` in `@stw/shared`.

## Brand icons

`scripts/generate-stw-icons.mjs` rebuilds `favicon.ico`, `icon.png`, `apple-icon.png`, and PWA icons under `public/icons/` (planet + seismic slash, GDD palette).

## Big Bang cinematic

`/big-bang` uses an R3F `BigBangCanvas` (instanced shards + bloom) driven by the shared `bigBangTimeline` / `survivesTimeline` progress.
