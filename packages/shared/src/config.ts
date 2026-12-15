/** Tunable design numbers — single source of truth. */
export const CONFIG = {
  schedule: {
    /** Override via SCHEDULE_PRESET env at runtime. */
    preset: "production" as "production" | "dev-fast",
    /** Production UTC wall-clock for the round's calendar day. */
    production: {
      createHourPrevDay: 23,
      votingStartHour: 0,
      countdownHour: 15,
      countdownMinute: 30,
      shakeStartHour: 16,
      proofStartHour: 17,
      computeHour: 18,
      revealMinuteOffset: 10, // 18:10
      aftershockHours: [19, 20.5, 22, 23.5] as const, // 19:00, 20:30, 22:00, 23:30
      settleNextDayHour: 0,
    },
    /** Dev-fast: compress a day into ~12 minutes from "now". */
    devFast: {
      votingAfterMs: 15_000,
      countdownAfterMs: 5 * 60_000,
      shakeAfterMs: 5.5 * 60_000,
      proofAfterMs: 6.5 * 60_000,
      computeAfterMs: 7.5 * 60_000,
      revealAfterMs: 7.5 * 60_000 + 10_000,
      aftershockAfterMs: [8 * 60_000, 9 * 60_000, 10 * 60_000, 11 * 60_000] as const,
      settleAfterMs: 12 * 60_000,
    },
  },
  voting: {
    swingWindowMinutes: 30,
    fogLastSeconds: 60,
  },
  magnitude: {
    min: 1.0,
    max: 9.9,
    base: 0.5,
    participantsCoef: 0.8,
    impactCoef: 2.7,
    aftershockMinMagnitude: 4.0,
    aftershockMaxBonus: 0.5,
  },
  rounds: {
    optionsPerRound: 3,
  },
  proof: {
    /** Max hamming distance for phash near-dupes (16 hex = 64 bits). */
    phashDupeThreshold: 5,
    /** Spot-check rate for screenshot proofs (0..1). */
    spotCheckRate: 0.05,
  },
  orbs: {
    dailyLogin: 5,
    voteReward: 2,
    proofReward: 8,
    swingMin: 1,
    swingMax: 50,
    fanWallCost: 1,
    heistEntryCost: 5,
    heistWinBonus: 25,
    mcBonus: 15,
  },
  spotlight: {
    durationHours: 24,
    fanWallMaxLen: 140,
    fanWallPerHour: 8,
  },
  heist: {
    durationMs: 30_000,
    starCount: 12,
    catchWindowMs: 450,
    catchRadius: 0.14,
    /** Minimum catches to steal the spotlight. */
    winThreshold: 6,
  },
  seasons: {
    lengthDays: 28,
  },
  fame: {
    vote: 1,
    proof: 3,
    mcBonus: 5,
    heistWin: 8,
    raidAct: 1,
    raidWinBonus: 10,
    /** Soft floor — Fade Away (later) uses 0. */
    min: 0,
  },
  raids: {
    /** In-game Heroes vs Villains window length. */
    durationMs: 2 * 60 * 60_000,
    actOrbCost: 1,
    actPower: 1,
    actsPerMinute: 20,
  },
  ports: {
    web: 3000,
    realtime: 4001,
    worker: 4002,
  },
  domains: {
    web: "stw.arsalandev.studio",
    ws: "ws.arsalandev.studio",
  },
} as const;

export type SchedulePreset = (typeof CONFIG.schedule)["preset"];

export function resolveSchedulePreset(env?: string | null): SchedulePreset {
  return env === "dev-fast" ? "dev-fast" : "production";
}
