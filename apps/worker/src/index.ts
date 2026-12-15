import { createServer } from "node:http";
import { CONFIG } from "@stw/shared";

const port = Number(process.env.PORT ?? process.env.WORKER_PORT ?? CONFIG.ports.worker);
const redisUrl = process.env.REDIS_URL;

/**
 * Phase 0: health HTTP only. BullMQ queues + round state machine land in Phase 2.
 * Redis URL is logged (presence only) so Railway wiring can be verified.
 */
const server = createServer((req, res) => {
  if (req.url === "/health") {
    res.writeHead(200, { "content-type": "application/json" });
    res.end(
      JSON.stringify({
        ok: true,
        service: "worker",
        redisConfigured: Boolean(redisUrl),
      }),
    );
    return;
  }
  res.writeHead(404);
  res.end();
});

server.listen(port, () => {
  console.log(
    `[@stw/worker] listening on :${port} (redisConfigured=${Boolean(redisUrl)})`,
  );
});
