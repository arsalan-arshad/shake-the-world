import assert from "node:assert/strict";
import {
  dareInjectAllowed,
  shouldGrantDareReward,
  skinEndsAt,
} from "./dares.js";
import { CONFIG } from "./config.js";

assert.equal(shouldGrantDareReward(false), true);
assert.equal(shouldGrantDareReward(true), false);

const now = new Date("2026-06-10T00:00:00Z");
assert.equal(dareInjectAllowed(null, now), true);
assert.equal(
  dareInjectAllowed(new Date("2026-06-09T00:00:00Z"), now),
  false,
);
assert.equal(
  dareInjectAllowed(new Date("2026-06-01T00:00:00Z"), now),
  true,
);

const ends = skinEndsAt(now);
assert.equal(
  ends.getTime() - now.getTime(),
  CONFIG.dares.skinDurationHours * 60 * 60_000,
);

console.log("all dare tests passed");
