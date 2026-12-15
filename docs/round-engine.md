# Round engine (Phase 2)

Server-authoritative daily round state machine driven by BullMQ on `apps/worker`.

## States

`scheduled → voting → countdown → shake → proof → compute → reveal → aftershocks → settled`

Illegal edges rejected via `canTransition` in `@stw/shared`. Jobs use idempotent ids: `round-{id}-{toStatus}` (BullMQ 5 forbids `:` in custom job ids).

## Schedule

| Preset | Behavior |
| --- | --- |
| `production` | UTC wall clock (create 23:00 prev day; vote 00:00; countdown 15:30; shake 16:00; proof 17:00; compute 18:00; reveal 18:10; aftershocks; settle next 00:00) |
| `dev-fast` | ~12 minutes from boot (`SCHEDULE_PRESET=dev-fast`) |

Set `SCHEDULE_PRESET` on the worker service.

## Queues

- `stw-rounds` — create-round, transition, ensure-demo-tasks
- `stw-scheduler` — repeatable tick (23:00 UTC prod, or every 12m in dev-fast)

## HTTP (web)

- `GET /api/rounds/current` — active round + `serverTime` (clients must not trust local clocks)
- `POST /api/rounds/:id/vote` — body `{ optionId }`; auth required; 1 vote/user
- `GET /api/rounds/:id/reveal` — magnitude FX payload (`QuakeFxPayload`); use `latest` as id for most recent revealed round

See also `docs/magnitude-formula.md`.

## Bootstrapping

If fewer than 3 approved daily tasks exist, the worker inserts harmless demo tasks (checklist all true) so the engine can run. Prefer real admin-approved pool in production.
