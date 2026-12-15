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

## Quake FX hook (Phase 6)

`WorldView` listens via `useQuakeWindowEvent` (`apps/web/src/lib/quake-fx.ts`). Deep camera shake / bloom remains for later polish; payload contract is `QuakeFxPayload` in `@stw/shared`.
