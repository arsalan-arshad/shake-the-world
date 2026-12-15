import assert from "node:assert/strict";
import { CONFIG } from "./config.js";

assert.ok(CONFIG.rateLimit.windowMs >= 60_000);
assert.ok(CONFIG.rateLimit.writeMax >= CONFIG.rateLimit.voteMax);
assert.ok(CONFIG.rateLimit.voteMax >= 1);
assert.ok(CONFIG.rateLimit.proofMax >= 1);
assert.ok(CONFIG.rateLimit.nominateMax >= 1);
assert.ok(CONFIG.rateLimit.deleteMax >= 1);

console.log("rate-limit.test.ts: ok");
