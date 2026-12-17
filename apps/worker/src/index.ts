import { createServer } from "node:http";
import { CONFIG, resolveSchedulePreset, utcDayKeyFromDate } from "@stw/shared";
import { waitForDatabase } from "./db.js";
import { createRedisConnection } from "./redis.js";
import { createQueues } from "./queues.js";
import { startRoundWorker, startSchedulerWorker } from "./processor.js";
import {
  bindAftershockQueue,
  createDailyRound,
  ensureDemoApprovedTasks,
  scheduleTransitionJobs,
} from "./round-service.js";
import { captureWorkerFatal, initWorkerSentry } from "./sentry.js";
import type { Queue } from "bullmq";
import type { RoundJob } from "./queues.js";

const port = Number(process.env.PORT ?? process.env.WORKER_PORT ?? CONFIG.ports.worker);
const preset = resolveSchedulePreset(process.env.SCHEDULE_PRESET);

let redisOk = false;
let dbOk = false;
let queueDepth: number | null = null;
let bootRoundOk: boolean | null = null;
let bootRoundError: string | null = null;

/**
 * BullMQ keeps failed jobs by id — a boot-time ETIMEDOUT would permanently
 * block `create-round-boot` / `create-round-YYYY-MM-DD` until removed.
 */
async function requeueCreateRoundJobs(
  rounds: ReturnType<typeof createQueues>["rounds"],
) {
  const today = utcDayKeyFromDate(new Date());
  const tomorrow = utcDayKeyFromDate(
    new Date(Date.now() + 24 * 60 * 60 * 1000),
  );
  const ids =
    preset === "dev-fast"
      ? [`create-round-boot-dev-fast`, `create-round-dev-fast-${today}`]
      : [`create-round-boot`, `create-round-${today}`, `create-round-${tomorrow}`];

  for (const id of ids) {
    const existing = await rounds.getJob(id);
    if (!existing) continue;
    const state = await existing.getState();
    if (state === "failed" || state === "completed") {
      await existing.remove();
      console.log(`[@stw/worker] removed ${state} job id=${id} for requeue`);
    }
  }

  // Production: ensure tomorrow's round exists (23:00 create window / boot catch-up).
  // Also ensure today's round if we're already in that UTC day (mid-day first launch).
  const createOpts = {
    attempts: 10,
    backoff: { type: "exponential" as const, delay: 5_000 },
    removeOnFail: 100,
  };

  if (preset === "production") {
    await rounds.add(
      "create-round",
      { kind: "create-round", dayKey: today },
      { jobId: `create-round-${today}`, delay: 3_000, ...createOpts },
    );
    await rounds.add(
      "create-round",
      { kind: "create-round", dayKey: tomorrow },
      { jobId: `create-round-${tomorrow}`, delay: 5_000, ...createOpts },
    );
  } else {
    await rounds.add(
      "create-round",
      { kind: "create-round" },
      {
        jobId: `create-round-boot-dev-fast`,
        delay: 2_000,
        ...createOpts,
      },
    );
  }
}

async function bootstrapRoundsInline(
  roundsQueue: Queue<RoundJob>,
) {
  try {
    await ensureDemoApprovedTasks();
    const dayKeys =
      preset === "production"
        ? [
            utcDayKeyFromDate(new Date()),
            utcDayKeyFromDate(new Date(Date.now() + 24 * 60 * 60 * 1000)),
          ]
        : [undefined];
    for (const dayKey of dayKeys) {
      const result = await createDailyRound(dayKey);
      await scheduleTransitionJobs(
        roundsQueue,
        result.round.id,
        result.timeline,
        result.round.status,
      );
      console.log(
        `[@stw/worker] boot round dayKey=${result.round.dayKey} created=${result.created} id=${result.round.id} status=${result.round.status}`,
      );
    }
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    bootRoundOk = false;
    bootRoundError = msg.slice(0, 300);
    console.error(`[@stw/worker] boot round create failed: ${msg}`);
    // Non-fatal — queue jobs / next deploy can retry.
    return;
  }
  bootRoundOk = true;
  bootRoundError = null;
}

async function main() {
  initWorkerSentry();
  // Postgres first — private Railway DNS can lag Redis/app boot.
  await waitForDatabase();
  dbOk = true;

  const connection = createRedisConnection();
  const { rounds, scheduler } = createQueues(connection);
  bindAftershockQueue(rounds);

  startRoundWorker(connection.duplicate(), rounds);
  startSchedulerWorker(connection.duplicate(), rounds);

  {
    const demo = await rounds.getJob("ensure-demo-tasks-boot");
    if (demo) {
      const state = await demo.getState();
      if (state === "failed" || state === "completed") {
        await demo.remove();
      }
    }
    await rounds.add(
      "ensure-demo-tasks",
      { kind: "ensure-demo-tasks" },
      { jobId: "ensure-demo-tasks-boot" },
    );
  }

  await requeueCreateRoundJobs(rounds);

  // Synchronous boot create — do not rely solely on BullMQ (failed job ids /
  // Redis hiccups previously left production with zero rounds).
  await bootstrapRoundsInline(rounds);

  // Production: daily tick at 23:00 UTC to create tomorrow's round
  if (preset === "production") {
    await scheduler.add(
      "daily-create",
      {},
      {
        repeat: { pattern: "0 23 * * *", tz: "UTC" },
        jobId: "scheduler-daily-create",
      },
    );
  } else {
    // Dev-fast: every 12 minutes poke create (idempotent per dayKey)
    await scheduler.add(
      "dev-fast-tick",
      {},
      {
        repeat: { every: 12 * 60_000 },
        jobId: "scheduler-dev-fast-tick",
      },
    );
  }

  redisOk = true;

  setInterval(() => {
    void rounds.getJobCounts().then((c) => {
      queueDepth = (c.waiting ?? 0) + (c.delayed ?? 0) + (c.active ?? 0);
    });
  }, 15_000).unref();

  const server = createServer((req, res) => {
    if (req.url === "/health") {
      res.writeHead(200, { "content-type": "application/json" });
      res.end(
        JSON.stringify({
          ok: true,
          service: "worker",
          redisOk,
          dbOk,
          schedulePreset: preset,
          /** production required for live days — see docs/release-checklist.md */
          scheduleOk: preset === "production",
          queueDepth,
          bootRoundOk,
          ...(bootRoundError ? { bootRoundError } : {}),
        }),
      );
      return;
    }
    res.writeHead(404);
    res.end();
  });

  server.listen(port, () => {
    console.log(
      `[@stw/worker] listening on :${port} preset=${preset} redisOk=${redisOk} dbOk=${dbOk}`,
    );
  });
}

main().catch(async (err) => {
  console.error("[@stw/worker] fatal", err);
  await captureWorkerFatal(err);
  process.exit(1);
});
