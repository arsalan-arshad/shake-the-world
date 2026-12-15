/** Tunable design numbers — single source of truth (Phase 0 stub; expand in Phase 1). */
export const CONFIG = {
  schedule: {
    preset: "production" as "production" | "dev-fast",
    shakeHourUtc: { startHour: 16, endHour: 17 },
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
  },
  ports: {
    web: 3000,
    realtime: 4001,
    worker: 4002,
  },
  domains: {
    web: "shake.arsalandev.studio",
    ws: "ws.shake.arsalandev.studio",
  },
} as const;
