# Planet graphics (Phase 3)

Client-only world view under `apps/web/src/graphics`.

## Features

- Procedural Earth-like planet (custom GLSL, no large textures)
- Seeded city lights (static list matching DB seed)
- Subtle rotation + orbit controls
- Quality tiers: `high` / `mid` / `low` (Zustand; auto-detect default)
- Lite 2D canvas fallback when WebGL is missing or user picks Lite
- Pauses / `frameloop="demand"` when `document.visibilityState !== "visible"`
- `epicenterSlug` stub on the graphics store for Phase 6 camera focus

## Out of scope here

Round engine, realtime presence, quake FX magnitude — later phases.
