import assert from "node:assert/strict";
import {
  computeLoginStreak,
  missionProgress,
  prevUtcDayKey,
  streakMilestoneFor,
} from "./streaks.js";

assert.equal(prevUtcDayKey("2026-12-17"), "2026-12-16");
assert.equal(prevUtcDayKey("2026-01-01"), "2025-12-31");

assert.equal(computeLoginStreak([], "2026-12-17"), 0);
assert.equal(computeLoginStreak(["2026-12-17"], "2026-12-17"), 1);
assert.equal(
  computeLoginStreak(["2026-12-15", "2026-12-16", "2026-12-17"], "2026-12-17"),
  3,
);
assert.equal(
  computeLoginStreak(["2026-12-14", "2026-12-16", "2026-12-17"], "2026-12-17"),
  2,
);
// Yesterday-only still counts until today breaks it
assert.equal(computeLoginStreak(["2026-12-16"], "2026-12-17"), 1);
assert.equal(computeLoginStreak(["2026-12-15"], "2026-12-17"), 0);

const missions = missionProgress({
  completedReasons: ["daily_login", "vote"],
});
assert.equal(missions.filter((m) => m.done).length, 2);
assert.equal(missions.find((m) => m.id === "proof")?.done, false);

assert.deepEqual(streakMilestoneFor(3), { days: 3, reward: 5 });
assert.deepEqual(streakMilestoneFor(7), { days: 7, reward: 15 });
assert.equal(streakMilestoneFor(2), null);

console.log("streaks.test.ts ok");
