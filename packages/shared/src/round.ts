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

export function canTransition(from: RoundStatus, to: RoundStatus): boolean {
  return (ROUND_TRANSITIONS[from] as readonly string[]).includes(to);
}

/**
 * Idempotent BullMQ job id: `round-{id}-{transition}`.
 * BullMQ 5 rejects custom ids that contain `:`.
 */
export function roundJobId(roundId: string, transition: string): string {
  return `round-${roundId}-${transition}`;
}

export const VoteInputSchema = z.object({
  optionId: z.string().uuid(),
});
