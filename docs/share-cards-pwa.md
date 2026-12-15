# Share cards, PWA, push (Phase 12)

## Share cards (1080×1920)

- Route: `GET /api/og/[kind]?roundId=&slug=&private=1&handle=`
- Kinds: `shake`, `big-bang`, `relic`, `revive`, `profile`
- Renderer: `apps/web/src/lib/og-card.tsx` (`next/og` `ImageResponse`)
- Privacy: no handle unless `private=1` (Settings toggle + share helper)
- UI: `ShareCardButton` on reveal, Big Bang, and relics

## Serwist PWA

- `@serwist/next` wraps `apps/web/next.config.ts`
- SW source: `apps/web/src/app/sw.ts` → `public/sw.js` (gitignored)
- Manifest: `apps/web/src/app/manifest.ts` + maskable icons under `public/icons/`
- Runtime: **NetworkOnly** for `/api/*` and WebSocket hosts; document fallback `/offline`
- Install: soft prompt via `PwaRegister`

## Web Push

- Subscribe: `POST /api/push/subscribe` (auth required)
- Public key: `GET /api/push/vapid`
- Worker sends: shake start, reveal, fame-raid open, ghost warning at settle
- Env: `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, optional `VAPID_SUBJECT`
- Kill switch: feature flag `push`

## Settings / Lite

- `/settings` — sound, motion, force Lite, private cards, push, quality, soft-delete
- Lite planet shows epicenter pulse, slop haze, skin tints, Algorithm ring
