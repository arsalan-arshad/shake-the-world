import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { CONFIG } from "./config.js";
import {
  aftershockBonusFromCompletions,
  aftershockSlotBonusCap,
  applyAftershockMagnitude,
  clampAftershockParentBonus,
} from "./aftershocks.js";

describe("aftershock bonus caps", () => {
  it("slot cap is maxBonus / maxSlots", () => {
    assert.equal(
      aftershockSlotBonusCap(),
      CONFIG.magnitude.aftershockMaxBonus / CONFIG.aftershocks.maxSlots,
    );
  });

  it("completions never exceed slot cap", () => {
    const huge = aftershockBonusFromCompletions(10_000);
    assert.ok(huge <= aftershockSlotBonusCap() + 1e-9);
  });

  it("parent bonus never exceeds aftershockMaxBonus", () => {
    const sum = aftershockSlotBonusCap() * 8;
    assert.equal(
      clampAftershockParentBonus(sum),
      CONFIG.magnitude.aftershockMaxBonus,
    );
  });

  it("parent magnitude rises at most +0.5", () => {
    const base = 5.2;
    const next = applyAftershockMagnitude(base, 9);
    assert.equal(next, Number((base + 0.5).toFixed(2)));
  });
});
