import assert from "node:assert/strict";
import {
  cooldownUntilFrom,
  isTargetEligible,
  normalizeFollowerDelta,
  raidImpact,
  scoreRaidSides,
} from "./real-world.js";
import { CONFIG } from "./config.js";

assert.equal(
  isTargetEligible({
    approved: false,
    status: "active",
    cooldownUntil: null,
  }),
  false,
  "unapproved never appears",
);

assert.equal(
  isTargetEligible({
    approved: true,
    status: "takedown",
    cooldownUntil: null,
  }),
  false,
  "takedown never appears",
);

assert.equal(
  isTargetEligible({
    approved: true,
    status: "retired",
    cooldownUntil: null,
  }),
  false,
  "retired never appears",
);

const now = new Date("2026-06-01T12:00:00Z");
assert.equal(
  isTargetEligible(
    {
      approved: true,
      status: "active",
      cooldownUntil: new Date("2026-06-10T12:00:00Z"),
    },
    now,
  ),
  false,
  "cooldown blocks",
);

assert.equal(
  isTargetEligible(
    {
      approved: true,
      status: "active",
      cooldownUntil: new Date("2026-05-01T12:00:00Z"),
    },
    now,
  ),
  true,
  "past cooldown ok",
);

const until = cooldownUntilFrom(now);
assert.equal(
  until.getTime() - now.getTime(),
  CONFIG.realWorld.cooldownDays * 24 * 60 * 60_000,
);

assert.equal(normalizeFollowerDelta(5_000, 10_000), 0.5);
assert.equal(normalizeFollowerDelta(50_000, 10_000), 1);
assert.equal(normalizeFollowerDelta(-100, 10_000), 0.01);

assert.equal(
  raidImpact({ trendTier: 1, deltaNorm: 1, proofQuality: 1 }),
  1,
);
assert.ok(
  Math.abs(
    raidImpact({ trendTier: 0, deltaNorm: 1, proofQuality: 0 }) - 0.3,
  ) < 1e-9,
);

const villainWin = scoreRaidSides({
  baseline: 100_000,
  result: 90_000,
  deltaTarget: 10_000,
});
assert.equal(villainWin.winnerTeam, "villain");
assert.equal(villainWin.dScore, 1);

const heroWin = scoreRaidSides({
  baseline: 100_000,
  result: 105_000,
  deltaTarget: 10_000,
});
assert.equal(heroWin.winnerTeam, "hero");
assert.equal(heroWin.dScore, 0.5);

const paired = scoreRaidSides({
  baseline: 100_000,
  result: 99_000,
  counterBaseline: 50_000,
  counterResult: 55_000,
  deltaTarget: 10_000,
});
assert.equal(paired.winnerTeam, "hero");
assert.equal(paired.heroDelta, 5_000);

console.log("all real-world tests passed");
