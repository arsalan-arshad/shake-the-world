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
    /** Trust-weighted bonus added per aftershock completion (honour/link). */
    aftershockBonusPerCompletion: 0.05,
  },
  aftershocks: {
    /** Max follow-up slots per parent shake (GDD: up to 4). */
    maxSlots: 4,
    /** Orbs for completing an aftershock task (idempotent once per slot). */
    completionReward: 3,
  },
  rounds: {
    optionsPerRound: 3,
  },
  proof: {
    /** Max hamming distance for phash near-dupes (16 hex = 64 bits). */
    phashDupeThreshold: 5,
    /** Spot-check rate for screenshot proofs (0..1). */
    spotCheckRate: 0.05,
    /** Client resize long-edge max before S3 upload. */
    maxImageEdge: 1280,
    /** Presigned PUT / GET TTL (seconds). */
    presignExpiresSeconds: 600,
    /** MIME types accepted for screenshot uploads. */
    allowedMime: ["image/jpeg", "image/png", "image/webp"] as const,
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
    /** Orbs for the invite creator when a code is redeemed. */
    inviteCreatorReward: 15,
    /** Orbs for the player who redeems an invite. */
    inviteRedeemReward: 10,
    /** Max invite-creator orb credits per ISO week. */
    inviteWeeklyCap: 5,
    /** Login-streak milestone orb bonuses (idempotent per streak day key). */
    streakMilestones: [
      { days: 3, reward: 5 },
      { days: 7, reward: 15 },
      { days: 14, reward: 30 },
      { days: 28, reward: 50 },
    ] as const,
  },
  friends: {
    /** Max pending outbound friend requests. */
    maxPendingOutgoing: 20,
    /** Max accepted friends. */
    maxFriends: 100,
  },
  fadeAway: {
    /** Hours without activity → ghost (alongside fame ≤ 0). */
    inactiveHours: 72,
    /** Self-revive orb spend. */
    selfReviveOrbCost: 25,
    /** Fame granted to a friend who revives a ghost. */
    friendReviveFame: 2,
    /** Fame restored to the revived player. */
    reviveFameBoost: 1,
  },
  trust: {
    /** Starting trust for new accounts. */
    initial: 0.2,
    /** Floor / ceiling for trust_score. */
    min: 0.05,
    max: 1.0,
    /** Penalty when a spot-check rejects a proof. */
    spotCheckRejectDelta: -0.15,
    /** Penalty when a report is filed against a player target. */
    reportDelta: -0.05,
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
    /** Orbs retained into the next season after Big Bang. */
    orbCarryFraction: 0.25,
  },
  /** Day-28 Mega Shake + Big Bang (Phase 11). */
  mega: {
    /** Season day index (1-based) for Mega Shake. */
    dayIndex: 28,
    /** Magnitude that triggers planet explode + rollover. */
    bigBangThreshold: 9.0,
    /** B += this per failed Mega (overtime) attempt. */
    overtimeBonusStep: 0.25,
    /** Stress bonus B hard cap (GDD: total cap 3.0). */
    bonusCap: 3.0,
    /** Typical “full stress” example used in charts. */
    chartFullStress: 1.5,
    /** Fraction of mean season magnitude normalised into unreleased energy (0..chartFullStress). */
    unreleasedEnergyScale: 0.15,
  },
  bigBang: {
    /** Cinematic duration ms (skippable). */
    durationMs: 20_000,
    /** Low-tier shard count for performance. */
    shardsLow: 24,
    shardsMid: 48,
    shardsHigh: 96,
  },
  relics: {
    catalog: [
      "fault-line-shard",
      "core-ember",
      "orbit-ring",
      "tide-glass",
      "signal-spike",
    ] as const,
  },
  fame: {
    vote: 1,
    proof: 3,
    mcBonus: 5,
    heistWin: 8,
    raidAct: 1,
    raidWinBonus: 10,
    /** Soft floor — Fade Away ghosts at 0. */
    min: 0,
    /** Fame credited on revive (also see fadeAway.reviveFameBoost). */
    revive: 1,
  },
  raids: {
    /** In-game Heroes vs Villains window length. */
    durationMs: 2 * 60 * 60_000,
    actOrbCost: 1,
    actPower: 1,
    actsPerMinute: 20,
  },
  /** Weekly Algorithm boss + slop (Phase 10). */
  boss: {
    name: "The Algorithm",
    /** HP for week 1 of a season. */
    baseHp: 1000,
    /** Extra max HP per subsequent ISO week index in the season. */
    hpPerWeek: 200,
    /** damage = floor(magnitude * damagePerMagnitude * (minDamageFactor + (1-minDamageFactor)*impact)) */
    damagePerMagnitude: 50,
    minDamageFactor: 0.15,
    /** Minimum impact to count as "reached a trend list" bonus path (still deals min damage below). */
    trendImpactGate: 0.33,
    /** Slop zones created when boss survives the week. */
    slopCityCount: 3,
    slopDurationDays: 7,
    slopOrbPenalty: 0.2,
  },
  /** World Dares + planet skins / collectibles (Phase 10). */
  dares: {
    injectCooldownDays: 7,
    goalParticipants: 10,
    skinDurationHours: 24,
    skins: ["potato", "pink_sky", "hats"] as const,
  },
  /** Real-world Unfollow Raid + Counter Shake (Phase 9). Manual actions only. */
  realWorld: {
    cooldownDays: 14,
    nominationOrbCost: 5,
    /** Distinct villains who must nominate the same target before injection. */
    nominationThreshold: 3,
    /** Snapshot offsets relative to Shake Hour start (minutes). */
    snapshotOffsetsMin: {
      baseline: -5,
      mid: 60,
      final: 120,
    },
    /** Default follower-delta normalisation target when admin omits one. */
    defaultDeltaTarget: 10_000,
    fameWinBonus: 12,
    /** Impact mix for raid tasks: I = 0.5·T + 0.3·D + 0.2·Q */
    impactWeights: { trend: 0.5, delta: 0.3, quality: 0.2 },
  },
  /** Redis fixed-window rate limits for write APIs (Phase 13). */
  rateLimit: {
    windowMs: 60_000,
    /** Default writes per window per identity. */
    writeMax: 60,
    /** Tighter buckets for expensive / spammy actions. */
    voteMax: 12,
    proofMax: 20,
    nominateMax: 8,
    deleteMax: 5,
    reportMax: 15,
    inviteMax: 20,
    friendMax: 30,
    proposalMax: 8,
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
