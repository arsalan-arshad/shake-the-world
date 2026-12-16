import { createServer } from "node:http";
import { CONFIG, resolveSchedulePreset } from "@stw/shared";
import { createRedisConnection } from "./redis.js";
import { createQueues } from "./queues.js";
import { startRoundWorker, startSchedulerWorker } from "./processor.js";
import { bindAftershockQueue } from "./round-service.js";

const port = Number(process.env.PORT ?? process.env.WORKER_PORT ?? CONFIG.ports.worker);
const preset = resolveSchedulePreset(process.env.SCHEDULE_PRESET);

let redisOk = false;
let queueDepth: number | null = null;

async function main() {
  const connection = createRedisConnection();
  const { rounds, scheduler } = createQueues(connection);
  bindAftershockQueue(rounds);

  startRoundWorker(connection.duplicate(), rounds);
  startSchedulerWorker(connection.duplicate(), rounds);

  // Bootstrap: ensure a round exists shortly after boot (idempotent job ids)
  await rounds.add(
    "ensure-demo-tasks",
    { kind: "ensure-demo-tasks" },
    { jobId: "ensure-demo-tasks-boot" },
  );
  await rounds.add(
    "create-round",
    { kind: "create-round" },
    {
      jobId:
        preset === "dev-fast"
          ? `create-round-boot-dev-fast`
          : `create-round-boot`,
      delay: 2_000,
    },
  );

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
          schedulePreset: preset,
          /** production required for live days — see docs/release-checklist.md */
          scheduleOk: preset === "production",
          queueDepth,
        }),
      );
      return;
    }
    res.writeHead(404);
    res.end();
  });

  server.listen(port, () => {
    console.log(
      `[@stw/worker] listening on :${port} preset=${preset} redisOk=${redisOk}`,
    );
  });
}

main().catch((err) => {
  console.error("[@stw/worker] fatal", err);
  process.exit(1);
});
