# Shake Hour + proof/trust (Phase 5)

Domains: `stw.arsalandev.studio` (web), `ws.arsalandev.studio` (realtime).

## Flow

1. Winner locks at `countdown` (Phase 2).
2. During `shake` / `proof`, players open the **deep link by hand** and tap **I did it**.
3. Submit one proof per round: `screenshot` | `link` | `honour`.

## Trust

| Kind | Base weight | Late (`proof` status) |
| --- | --- | --- |
| screenshot | 1.0 | ×0.5 |
| link | 0.75 | ×0.5 |
| honour | 0.4 | ×0.5 |

## Dupes

- Exact `sha256` match in the same round → reject (`dupe_sha256`)
- Near-dupe `phash` (hamming ≤ `CONFIG.proof.phashDupeThreshold`) → reject (`dupe_phash`)
- Screenshots may be queued for spot-check (`spotCheckRate`)

Screenshot proofs **require** a private S3 (or S3-compatible) upload via `POST /api/proofs/presign` then PUT; clients resize ≤1280 and strip EXIF before upload. See [proof-friends-moderation.md](./proof-friends-moderation.md).

## APIs

- `GET /api/rounds/:id/shake` — task deep link (shake/proof only), city counters, proof stats
- `POST /api/rounds/:id/did-it` — auth; marks participation
- `POST /api/proofs/presign` — auth; returns private PUT URL + `storageKey`
- `POST /api/rounds/:id/proof` — auth; body per `ProofSubmitSchema` (`storageKey` required for screenshots)
- `GET /api/proofs/:id/image` — admin/moderator short-lived GET (or `?redirect=1`)

## UI

`/shake` — signed-in Shake Hour client (no R3F).
