# Proof uploads, Fade Away / friends, moderation

Closes GDD gaps for screenshot storage, Fade Away + invites, and admin queues.

## Screenshot proofs (S3 presign)

1. Client resizes long edge ≤ `CONFIG.proof.maxImageEdge` (1280), redraws to strip EXIF.
2. `POST /api/proofs/presign` → private PUT URL + `storageKey`.
3. Client `PUT`s bytes to object storage.
4. `POST /api/rounds/:id/proof` with `kind=screenshot`, `sha256`, `phash`, **`storageKey` required**.
5. Feature flag `uploads` gates screenshot kind + presign.
6. Admin spot-check: `/admin/moderation` → approve / reject (reject zeros trust weight, sets `purgedAt`, lowers `trust_score`).
7. Private image view: `GET /api/proofs/:id/image` (mod/admin; `?redirect=1` for browser).

### Railway env (web)

| Var | Notes |
| --- | --- |
| `S3_ENDPOINT` | Optional; set for R2 / MinIO / Railway bucket endpoint |
| `S3_REGION` | e.g. `auto` (R2) or AWS region |
| `S3_BUCKET` | Private bucket (no public list/read) |
| `S3_ACCESS_KEY_ID` | Access key |
| `S3_SECRET_ACCESS_KEY` | Secret key |

Do **not** make the bucket public. Presigned URLs expire after `CONFIG.proof.presignExpiresSeconds` (600).

## Fade Away + friends / invites

- Ghost when **fame ≤ 0** or **`last_active_at` older than 72h** (worker settle + `applyFadeAwayGhosts`).
- Ghosts **cannot** fame-raid or fan-wall; they **can** still shake / prove.
- Friend revive: accepted friends → `POST /api/friends/revive`.
- Self-revive: `POST /api/me/ghost` spends `CONFIG.fadeAway.selfReviveOrbCost` orbs.
- Invites: create / redeem with orb rewards + weekly creator cap.
- UI: `/friends`.

## Moderation

| Surface | Path |
| --- | --- |
| Spot-check / reports / proposals / keywords | `/admin/moderation` |
| Player task proposal | `/propose` → `POST /api/proposals` |
| Report | `POST /api/reports` |

Banned keywords auto-flag proposals (`status=flagged`). Approving a proposal creates a **draft** task; admin still completes the four-point checklist on `/admin/tasks`.
