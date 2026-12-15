import assert from "node:assert/strict";
import {
  BOSS_DAMAGE_TEST_VECTORS,
  bossDamageFromShake,
  bossMaxHp,
  didReachTrend,
  isoWeekKey,
} from "./boss.js";
import { CONFIG } from "./config.js";

assert.equal(bossMaxHp(1), CONFIG.boss.baseHp);
assert.equal(bossMaxHp(2), CONFIG.boss.baseHp + CONFIG.boss.hpPerWeek);
assert.equal(bossMaxHp(3), CONFIG.boss.baseHp + 2 * CONFIG.boss.hpPerWeek);

for (const v of BOSS_DAMAGE_TEST_VECTORS) {
  assert.equal(
    bossDamageFromShake(v.input),
    v.expected,
    v.name,
  );
}

assert.equal(didReachTrend(0.2), false);
assert.equal(didReachTrend(0.33), true);

const key = isoWeekKey(new Date("2026-06-01T12:00:00Z"));
assert.match(key, /^\d{4}-W\d{2}$/);

console.log("all boss tests passed");
