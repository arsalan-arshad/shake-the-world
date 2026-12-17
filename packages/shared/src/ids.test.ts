import assert from "node:assert/strict";
import { isUuid } from "./ids.js";

assert.equal(isUuid("latest"), false);
assert.equal(isUuid("not-a-uuid"), false);
assert.equal(isUuid(""), false);
assert.equal(isUuid("53f4be03-9588-43d3-af1e-cf15fbde9bfb"), true);
assert.equal(isUuid("53F4BE03-9588-43D3-AF1E-CF15FBDE9BFB"), true);

console.log("ids.test.ts: ok");
