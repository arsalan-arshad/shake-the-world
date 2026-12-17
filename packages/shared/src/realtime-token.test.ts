import assert from "node:assert/strict";
import { resolveAuthSecret, REALTIME_TOKEN_TTL_SEC } from "./realtime-token.js";

assert.equal(REALTIME_TOKEN_TTL_SEC, 60);
assert.equal(resolveAuthSecret({ AUTH_SECRET: "abc" }), "abc");
assert.equal(resolveAuthSecret({ NEXTAUTH_SECRET: "xyz" }), "xyz");
assert.equal(
  resolveAuthSecret({ AUTH_SECRET: "a", NEXTAUTH_SECRET: "b" }),
  "a",
);
assert.equal(resolveAuthSecret({}), null);
assert.equal(resolveAuthSecret({ AUTH_SECRET: "  " }), null);

console.log("realtime-token.test.ts ok");
