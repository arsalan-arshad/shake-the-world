import assert from "node:assert/strict";
import {
  STRESS_BONUS_TEST_VECTORS,
  bigBangTimeline,
  carryOrbs,
  computeStressBonus,
  isBigBangMagnitude,
  planSeasonRollover,
  survivesTimeline,
} from "./big-bang.js";
import { CONFIG } from "./config.js";

for (const v of STRESS_BONUS_TEST_VECTORS) {
  assert.equal(computeStressBonus(v.input), v.expected, v.name);
}

assert.equal(
  computeStressBonus({ meanSeasonMagnitude: 0, overtimeAttempts: 2 }),
  0.5,
);
assert.equal(isBigBangMagnitude(8.9), false);
assert.equal(isBigBangMagnitude(9.0), true);
assert.equal(isBigBangMagnitude(9.9), true);

assert.equal(carryOrbs(100), 25);
assert.equal(carryOrbs(3), 0);
assert.equal(carryOrbs(0), 0);

const plan = planSeasonRollover({
  seasonNumber: 1,
  magnitude: 9.2,
  now: new Date("2026-06-01T00:00:00Z"),
});
assert.equal(plan.bigBang, true);
assert.equal(plan.nextSeasonNumber, 2);
assert.equal(plan.archivedSeasonNumber, 1);
assert.match(plan.planetSeed, /^s2-/);

const survive = planSeasonRollover({ seasonNumber: 1, magnitude: 7 });
assert.equal(survive.bigBang, false);

assert.equal(bigBangTimeline(0).phase, "crack");
assert.equal(bigBangTimeline(0.5).phase, "flash");
assert.equal(bigBangTimeline(1).phase, "new_planet");
assert.equal(survivesTimeline(1).phase, "survives");

assert.equal(CONFIG.mega.overtimeBonusStep, 0.25);
assert.equal(CONFIG.mega.bigBangThreshold, 9.0);

console.log("all big-bang tests passed");
