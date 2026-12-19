import assert from "node:assert/strict";
import { pickCurrentRound } from "./current-round.js";

const dec17 = {
  id: "17",
  status: "voting",
  scheduledAt: "2026-12-16T23:00:00.000Z",
};
const dec18 = {
  id: "18",
  status: "settled",
  scheduledAt: "2026-12-17T23:00:00.000Z",
};
const dec19 = {
  id: "19",
  status: "voting",
  scheduledAt: "2026-12-18T23:00:00.000Z",
};
const dec20 = {
  id: "20",
  status: "scheduled",
  scheduledAt: "2026-12-19T23:00:00.000Z",
};

assert.equal(
  pickCurrentRound([dec17, dec18, dec19, dec20])?.id,
  "19",
  "today's voting round beats a stuck older vote and tomorrow's scheduled row",
);

assert.equal(
  pickCurrentRound([dec18, dec20])?.id,
  "20",
  "soonest scheduled round when nothing is in play",
);

assert.equal(pickCurrentRound([dec18]), null);

assert.equal(
  pickCurrentRound([
    { id: "shake", status: "shake", scheduledAt: "2026-12-18T23:00:00.000Z" },
    dec20,
  ])?.id,
  "shake",
);

console.log("current-round.test.ts: ok");
