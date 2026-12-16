import assert from "node:assert/strict";
import { PushKindSchema, pushCopy } from "./push.js";

assert.equal(PushKindSchema.parse("shake_starting"), "shake_starting");
assert.equal(PushKindSchema.parse("reveal"), "reveal");
assert.equal(PushKindSchema.parse("raid_against_you"), "raid_against_you");
assert.equal(PushKindSchema.parse("ghost_warning"), "ghost_warning");
assert.throws(() => PushKindSchema.parse("nope"));

const shake = pushCopy("shake_starting");
assert.match(shake.title, /Shake Hour/i);
assert.equal(shake.url, "/shake");

const reveal = pushCopy("reveal", { magnitude: 6.2 });
assert.match(reveal.title, /M6\.2/);
assert.equal(reveal.url, "/reveal");

const raid = pushCopy("raid_against_you");
assert.equal(raid.url, "/raid");

const ghost = pushCopy("ghost_warning");
assert.equal(ghost.url, "/friends");

console.log("push.test.ts: ok");
