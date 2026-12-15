import { z } from "zod";

export const RoundStatusSchema = z.enum([
  "scheduled",
  "voting",
  "countdown",
  "shake",
  "proof",
  "compute",
  "reveal",
  "aftershocks",
  "settled",
]);

export type RoundStatus = z.infer<typeof RoundStatusSchema>;

/** Allowed state-machine edges (server-authoritative). */
export const ROUND_TRANSITIONS: Record<RoundStatus, readonly RoundStatus[]> = {
  scheduled: ["voting"],
  voting: ["countdown"],
  countdown: ["shake"],
  shake: ["proof"],
  proof: ["compute"],
  compute: ["reveal"],
  reveal: ["aftershocks", "settled"],
  aftershocks: ["settled"],
  settled: [],
};
