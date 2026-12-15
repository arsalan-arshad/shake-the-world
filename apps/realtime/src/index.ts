import { createServer } from "node:http";
import { Server } from "socket.io";
import { CONFIG } from "@stw/shared";

const port = Number(process.env.PORT ?? process.env.REALTIME_PORT ?? CONFIG.ports.realtime);
const corsOrigin =
  process.env.REALTIME_CORS_ORIGIN ??
  process.env.NEXTAUTH_URL ??
  `http://localhost:${CONFIG.ports.web}`;

const httpServer = createServer((req, res) => {
  if (req.url === "/health") {
    res.writeHead(200, { "content-type": "application/json" });
    res.end(JSON.stringify({ ok: true, service: "realtime" }));
    return;
  }
  res.writeHead(404);
  res.end();
});

const io = new Server(httpServer, {
  cors: { origin: corsOrigin, methods: ["GET", "POST"] },
  path: "/socket.io",
});

io.on("connection", (socket) => {
  socket.emit("server:hello", {
    service: "realtime",
    serverTime: Date.now(),
    message: "Shake the World realtime (Phase 0 scaffold)",
  });
});

httpServer.listen(port, () => {
  console.log(`[@stw/realtime] listening on :${port}`);
});
