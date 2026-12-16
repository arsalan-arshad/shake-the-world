import { Worker, type Job } from "bullmq";
import type { Redis } from "ioredis";
import { resolveSchedulePreset, utcDayKeyFromDate } from "@stw/shared";
import {
  ROUND_QUEUE,
  SCHEDULER_QUEUE,
  type RoundJob,
} from "./queues.js";
import {
  activateAftershock,
  applyTransition,
  createDailyRound,
  ensureDemoApprovedTasks,
  scheduleTransitionJobs,
} from "./round-service.js";
import type { Queue } from "bullmq";

export function startRoundWorker(
  connection: Redis,
  roundsQueue: Queue<RoundJob>,
) {
  const worker = new Worker<RoundJob>(
    ROUND_QUEUE,
    async (job: Job<RoundJob>) => {
      const data = job.data;
      if (data.kind === "ensure-demo-tasks") {
        const n = await ensureDemoApprovedTasks();
        return { ok: true, approvedCount: n };
      }

      if (data.kind === "activate-aftershock") {
        const result = await activateAftershock(data.aftershockId);
        console.log(
          `[@stw/worker] aftershock ${data.aftershockId} activated=${result.activated}`,
        );
        return result;
      }

      if (data.kind === "create-round") {
        const preset = resolveSchedulePreset(process.env.SCHEDULE_PRESET);
        let dayKey = data.dayKey;
        if (!dayKey && preset === "production") {
          const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000);
          dayKey = utcDayKeyFromDate(tomorrow);
        }
        const result = await createDailyRound(dayKey);
        await scheduleTransitionJobs(
          roundsQueue,
          result.round.id,
          result.timeline,
          result.round.status,
        );
        console.log(
          `[@stw/worker] round ${result.round.dayKey} ${result.created ? "created" : "exists"} id=${result.round.id}`,
        );
        return {
          ok: true,
          created: result.created,
          roundId: result.round.id,
          dayKey: result.round.dayKey,
        };
      }

      if (data.kind === "transition") {
        const result = await applyTransition(data.roundId, data.from, data.to);
        console.log(
          `[@stw/worker] transition ${data.from}→${data.to} round=${data.roundId} skipped=${result.skipped}`,
        );
        return result;
      }

      throw new Error(`Unknown job kind: ${(data as { kind: string }).kind}`);
    },
    {
      connection,
      concurrency: Number(process.env.WORKER_CONCURRENCY ?? 5),
    },
  );

  worker.on("failed", (job, err) => {
    console.error(`[@stw/worker] job failed id=${job?.id}`, err);
  });

  return worker;
}

/** Repeating scheduler: create tomorrow's round (prod) or ensure a live round (dev-fast). */
export function startSchedulerWorker(connection: Redis, roundsQueue: Queue<RoundJob>) {
  const worker = new Worker(
    SCHEDULER_QUEUE,
    async () => {
      const preset = resolveSchedulePreset(process.env.SCHEDULE_PRESET);
      if (preset === "dev-fast") {
        await roundsQueue.add(
          "create-round",
          { kind: "create-round" },
          { jobId: `create-round-dev-fast-${utcDayKeyFromDate(new Date())}` },
        );
        return { ok: true, preset };
      }
      const tomorrow = utcDayKeyFromDate(new Date(Date.now() + 24 * 60 * 60 * 1000));
      await roundsQueue.add(
        "create-round",
        { kind: "create-round", dayKey: tomorrow },
        { jobId: `create-round-${tomorrow}` },
      );
      return { ok: true, preset, dayKey: tomorrow };
    },
    { connection, concurrency: 1 },
  );
  return worker;
}
