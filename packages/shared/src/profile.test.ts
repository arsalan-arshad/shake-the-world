import assert from "node:assert/strict";
import { HandleSchema, profileComplete, ProfileUpdateSchema } from "./profile.js";

assert.equal(HandleSchema.parse("Karachi_quake"), "karachi_quake");
assert.throws(() => HandleSchema.parse("ab"));
assert.throws(() => HandleSchema.parse("Bad Handle!"));

assert.equal(profileComplete({ handle: "alice", cityId: "53f4be03-9588-43d3-af1e-cf15fbde9bfb" }), true);
assert.equal(profileComplete({ handle: null, cityId: "53f4be03-9588-43d3-af1e-cf15fbde9bfb" }), false);
assert.equal(profileComplete({ handle: "alice", cityId: null }), false);

const parsed = ProfileUpdateSchema.parse({
  handle: "Bob_1",
  name: "Bob",
  cityId: "53f4be03-9588-43d3-af1e-cf15fbde9bfb",
  rulesAccepted: true,
});
assert.equal(parsed.handle, "bob_1");

console.log("profile.test.ts: ok");
