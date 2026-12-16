import assert from "node:assert/strict";
import { clampTrust, findBannedKeyword } from "./moderation.js";
import { CONFIG } from "./config.js";

assert.equal(clampTrust(2), CONFIG.trust.max);
assert.equal(clampTrust(-1), CONFIG.trust.min);
assert.equal(clampTrust(0.5), 0.5);

assert.equal(findBannedKeyword("Hello password dump", ["password"]), "password");
assert.equal(findBannedKeyword("Safe task idea", ["credential", "token"]), null);

console.log("moderation.test.ts: ok");
