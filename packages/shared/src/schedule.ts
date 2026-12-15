import { CONFIG, type SchedulePreset } from "./config.js";
import type { RoundStatus } from "./round.js";

export type RoundTimeline = {
  dayKey: string;
  scheduledAt: Date;
  votingStartsAt: Date;
  countdownAt: Date;
  shakeStartsAt: Date;
  proofStartsAt: Date;
  computeAt: Date;
  revealAt: Date;
  aftershockAts: Date[];
  settledAt: Date;
};

function utcDayKey(d: Date): string {
  return d.toISOString().slice(0, 10);
}

function atUtc(
  year: number,
  monthIndex: number,
  day: number,
  hour: number,
  minute = 0,
): Date {
  return new Date(Date.UTC(year, monthIndex, day, hour, minute, 0, 0));
}

/** Build production timeline for a round whose Shake Hour is on `dayKey` (YYYY-MM-DD UTC). */
export function productionTimeline(dayKey: string): RoundTimeline {
  const [y, m, d] = dayKey.split("-").map(Number) as [number, number, number];
  const p = CONFIG.schedule.production;
  const scheduledAt = atUtc(y, m - 1, d - 1, p.createHourPrevDay, 0);
  const votingStartsAt = atUtc(y, m - 1, d, p.votingStartHour, 0);
  const countdownAt = atUtc(y, m - 1, d, p.countdownHour, p.countdownMinute);
  const shakeStartsAt = atUtc(y, m - 1, d, p.shakeStartHour, 0);
  const proofStartsAt = atUtc(y, m - 1, d, p.proofStartHour, 0);
  const computeAt = atUtc(y, m - 1, d, p.computeHour, 0);
  const revealAt = atUtc(y, m - 1, d, p.computeHour, p.revealMinuteOffset);
  const aftershockAts = p.aftershockHours.map((h) => {
    const hour = Math.floor(h);
    const minute = Math.round((h - hour) * 60);
    return atUtc(y, m - 1, d, hour, minute);
  });
  const settledAt = atUtc(y, m - 1, d + 1, p.settleNextDayHour, 0);
  return {
    dayKey,
    scheduledAt,
    votingStartsAt,
    countdownAt,
    shakeStartsAt,
    proofStartsAt,
    computeAt,
    revealAt,
    aftershockAts,
    settledAt,
  };
}

/** Dev-fast timeline anchored at `now` (round dayKey = UTC date of now). */
export function devFastTimeline(now = new Date()): RoundTimeline {
  const dayKey = utcDayKey(now);
  const d = CONFIG.schedule.devFast;
  const t0 = now.getTime();
  return {
    dayKey,
    scheduledAt: now,
    votingStartsAt: new Date(t0 + d.votingAfterMs),
    countdownAt: new Date(t0 + d.countdownAfterMs),
    shakeStartsAt: new Date(t0 + d.shakeAfterMs),
    proofStartsAt: new Date(t0 + d.proofAfterMs),
    computeAt: new Date(t0 + d.computeAfterMs),
    revealAt: new Date(t0 + d.revealAfterMs),
    aftershockAts: d.aftershockAfterMs.map((ms) => new Date(t0 + ms)),
    settledAt: new Date(t0 + d.settleAfterMs),
  };
}

export function buildTimeline(
  preset: SchedulePreset,
  opts?: { dayKey?: string; now?: Date },
): RoundTimeline {
  if (preset === "dev-fast") return devFastTimeline(opts?.now);
  const dayKey =
    opts?.dayKey ??
    utcDayKey(
      new Date((opts?.now ?? new Date()).getTime() + 24 * 60 * 60 * 1000),
    );
  return productionTimeline(dayKey);
}

/** Next status transition after `from`, based on timeline clock. */
export function nextTransitionAt(
  from: RoundStatus,
  timeline: RoundTimeline,
): { to: RoundStatus; at: Date } | null {
  switch (from) {
    case "scheduled":
      return { to: "voting", at: timeline.votingStartsAt };
    case "voting":
      return { to: "countdown", at: timeline.countdownAt };
    case "countdown":
      return { to: "shake", at: timeline.shakeStartsAt };
    case "shake":
      return { to: "proof", at: timeline.proofStartsAt };
    case "proof":
      return { to: "compute", at: timeline.computeAt };
    case "compute":
      return { to: "reveal", at: timeline.revealAt };
    case "reveal":
      return { to: "aftershocks", at: timeline.aftershockAts[0] ?? timeline.settledAt };
    case "aftershocks":
      return { to: "settled", at: timeline.settledAt };
    case "settled":
      return null;
  }
}

export function utcDayKeyFromDate(d: Date): string {
  return utcDayKey(d);
}
