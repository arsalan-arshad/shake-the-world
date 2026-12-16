import { Queue } from "bullmq";
import type { Redis } from "ioredis";
import type { RoundStatus } from "@stw/shared";

export const ROUND_QUEUE = "stw-rounds";
export const SCHEDULER_QUEUE = "stw-scheduler";

export type TransitionJob = {
  kind: "transition";
  roundId: string;
  from: RoundStatus;
  to: RoundStatus;
};

export type CreateRoundJob = {
  kind: "create-round";
  /** Target dayKey (UTC). If omitted, worker picks tomorrow (prod) or today (dev-fast). */
  dayKey?: string;
};

export type EnsureDemoTasksJob = {
  kind: "ensure-demo-tasks";
};

export type ActivateAftershockJob = {
  kind: "activate-aftershock";
  aftershockId: string;
};

export type RoundJob =
  | TransitionJob
  | CreateRoundJob
  | EnsureDemoTasksJob
  | ActivateAftershockJob;

export function createQueues(connection: Redis) {
  const rounds = new Queue<RoundJob>(ROUND_QUEUE, { connection });
  const scheduler = new Queue(SCHEDULER_QUEUE, { connection });
  return { rounds, scheduler };
}
