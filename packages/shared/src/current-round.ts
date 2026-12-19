import type { RoundStatus } from "./round.js";

export type CurrentRoundCandidate = {
  status: RoundStatus | string;
  scheduledAt: Date | string | null;
};

const IN_PLAY: ReadonlySet<string> = new Set([
  "voting",
  "countdown",
  "shake",
  "proof",
  "compute",
  "reveal",
  "aftershocks",
]);

function scheduledMs(value: Date | string | null): number {
  if (!value) return 0;
  const ms = value instanceof Date ? value.getTime() : Date.parse(value);
  return Number.isFinite(ms) ? ms : 0;
}

/**
 * Pick the round players should see as "today".
 * Prefer the latest in-play round (voting through aftershocks) over a later
 * scheduled row the worker already created for tomorrow.
 */
export function pickCurrentRound<T extends CurrentRoundCandidate>(
  rounds: readonly T[],
): T | null {
  const open = rounds.filter((r) => r.status !== "settled");
  const inPlay = open.filter((r) => IN_PLAY.has(r.status));
  if (inPlay.length > 0) {
    return [...inPlay].sort(
      (a, b) => scheduledMs(b.scheduledAt) - scheduledMs(a.scheduledAt),
    )[0]!;
  }
  const scheduled = open.filter((r) => r.status === "scheduled");
  if (scheduled.length === 0) return null;
  return [...scheduled].sort(
    (a, b) => scheduledMs(a.scheduledAt) - scheduledMs(b.scheduledAt),
  )[0]!;
}
