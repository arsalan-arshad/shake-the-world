import assert from "node:assert/strict";
import { shouldGhost } from "./friends.js";
import { CONFIG } from "./config.js";

assert.equal(shouldGhost({ fame: 0, lastActiveAt: new Date() }), true);
assert.equal(shouldGhost({ fame: 5, lastActiveAt: new Date() }), false);

const old = new Date(Date.now() - (CONFIG.fadeAway.inactiveHours + 1) * 3600_000);
assert.equal(shouldGhost({ fame: 10, lastActiveAt: old }), true);

const recent = new Date(Date.now() - 60_000);
assert.equal(shouldGhost({ fame: 10, lastActiveAt: recent }), false);

console.log("friends.test.ts: ok");
