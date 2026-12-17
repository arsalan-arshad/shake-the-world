import { createServer } from "node:http";
import { Server } from "socket.io";
import { createAdapter } from "@socket.io/redis-adapter";
import {
  CLIENT_EVENTS,
  CONFIG,
  PresenceJoinSchema,
  SERVER_EVENTS,
  STW_EVENTS_CHANNEL,
  TapEventSchema,
  type StwBusEvent,
} from "@stw/shared";
import { authSecretConfigured, verifyRealtimeToken } from "./auth.js";
import { createRedis } from "./redis.js";
import {
  heartbeatPresence,
  joinPresence,
  leavePresence,
  readPresence,
} from "./presence.js";
import { recordTap } from "./taps.js";
import { buildSnapshot, setCurrentRound } from "./snapshot.js";
import { captureRealtimeFatal, initRealtimeSentry } from "./sentry.js";

const port = Number(
  process.env.PORT ?? process.env.REALTIME_PORT ?? CONFIG.ports.realtime,
);
const corsOrigin = (
  process.env.REALTIME_CORS_ORIGIN ??
  process.env.AUTH_URL ??
  process.env.NEXTAUTH_URL ??
  `http://localhost:${CONFIG.ports.web}`
)
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean);

async function main() {
  initRealtimeSentry();
  const redis = createRedis();
  const pubClient = redis.duplicate();
  const subClient = redis.duplicate();
  const busSub = redis.duplicate();

  await redis.ping();

  const httpServer = createServer(async (req, res) => {
    if (req.url === "/health") {
      let redisOk = false;
      try {
        redisOk = (await redis.ping()) === "PONG";
      } catch {
        redisOk = false;
      }
      const presence = redisOk ? await readPresence(redis) : { online: 0 };
      res.writeHead(200, { "content-type": "application/json" });
      res.end(
        JSON.stringify({
          ok: true,
          service: "realtime",
          redisOk,
          online: presence.online,
        }),
      );
      return;
    }
    res.writeHead(404);
    res.end();
  });

  const io = new Server(httpServer, {
    cors: { origin: corsOrigin, methods: ["GET", "POST"] },
    path: "/socket.io",
    transports: ["websocket", "polling"],
  });

  io.adapter(createAdapter(pubClient, subClient));

  const requireJwt = authSecretConfigured();
  if (!requireJwt) {
    console.warn(
      "[@stw/realtime] AUTH_SECRET / NEXTAUTH_SECRET unset — socket JWT soft-open",
    );
  }

  io.use(async (socket, next) => {
    const token =
      (socket.handshake.auth as { token?: unknown } | undefined)?.token ??
      socket.handshake.query?.token;
    const verified = await verifyRealtimeToken(token);
    if (verified) {
      socket.data.userId = verified.userId;
      socket.data.guest = verified.guest;
      next();
      return;
    }
    if (!requireJwt) {
      socket.data.userId = null;
      socket.data.guest = true;
      next();
      return;
    }
    next(new Error("unauthorized"));
  });

  // Cross-service bus (worker/web → realtime)
  await busSub.subscribe(STW_EVENTS_CHANNEL);
  busSub.on("message", (channel, raw) => {
    if (channel !== STW_EVENTS_CHANNEL) return;
    try {
      const evt = JSON.parse(raw) as StwBusEvent;
      if (evt.type === "round.status") {
        void setCurrentRound(redis, {
          id: evt.roundId,
          status: evt.status,
          dayKey: evt.dayKey ?? "",
        });
      }
      if (evt.type === "tap") {
        io.emit(SERVER_EVENTS.tapFanout, evt.payload);
      }
      if (evt.type === "quake.reveal") {
        io.emit(SERVER_EVENTS.quakeReveal, evt.payload);
      }
      if (evt.type === "spotlight.awarded") {
        io.emit(SERVER_EVENTS.spotlightAwarded, {
          userId: evt.userId,
          roundId: evt.roundId,
          reason: evt.reason,
          endsAt: evt.endsAt,
        });
      }
    } catch (err) {
      console.warn("[@stw/realtime] bad bus message", err);
    }
  });

  io.on("connection", (socket) => {
    socket.emit(SERVER_EVENTS.hello, {
      service: "realtime",
      serverTime: Date.now(),
      message: "Shake the World realtime",
      userId: socket.data.userId ?? null,
      guest: Boolean(socket.data.guest),
    });

    socket.on(CLIENT_EVENTS.presenceJoin, async (payload, ack?) => {
      const parsed = PresenceJoinSchema.safeParse(payload ?? {});
      if (!parsed.success) {
        socket.emit(SERVER_EVENTS.error, { code: "bad_presence" });
        if (typeof ack === "function") ack({ ok: false });
        return;
      }
      const join = {
        ...parsed.data,
        userId: parsed.data.userId ?? socket.data.userId ?? undefined,
      };
      const state = await joinPresence(redis, socket.id, join);
      if (parsed.data.cityId) socket.join(`city:${parsed.data.cityId}`);
      io.emit(SERVER_EVENTS.presenceUpdate, state);
      if (typeof ack === "function") ack({ ok: true, ...state });
    });

    socket.on(CLIENT_EVENTS.tap, async (payload, ack?) => {
      const parsed = TapEventSchema.safeParse(payload ?? {});
      if (!parsed.success) {
        socket.emit(SERVER_EVENTS.error, { code: "bad_tap" });
        if (typeof ack === "function") ack({ ok: false });
        return;
      }
      await recordTap(redis, parsed.data.kind);
      const fanout = {
        ...parsed.data,
        at: Date.now(),
        socketId: socket.id,
      };
      io.emit(SERVER_EVENTS.tapFanout, fanout);
      // Also publish on bus for other services / future workers
      await redis.publish(
        STW_EVENTS_CHANNEL,
        JSON.stringify({
          type: "tap",
          payload: fanout,
        } as StwBusEvent),
      );
      if (typeof ack === "function") ack({ ok: true });
    });

    socket.on(CLIENT_EVENTS.ping, async () => {
      await heartbeatPresence(redis, socket.id);
      socket.emit(SERVER_EVENTS.pong, { serverTime: Date.now() });
    });

    socket.on("disconnect", async () => {
      const state = await leavePresence(redis, socket.id);
      io.emit(SERVER_EVENTS.presenceUpdate, state);
    });
  });

  // 1 Hz world snapshot
  const snapshotTimer = setInterval(() => {
    void buildSnapshot(redis)
      .then((snap) => {
        io.emit(SERVER_EVENTS.snapshot, snap);
      })
      .catch((err) => console.error("[@stw/realtime] snapshot failed", err));
  }, 1000);

  httpServer.listen(port, () => {
    console.log(
      `[@stw/realtime] listening on :${port} cors=${corsOrigin.join("|")}`,
    );
  });

  const shutdown = async () => {
    clearInterval(snapshotTimer);
    io.close();
    httpServer.close();
    await Promise.allSettled([
      redis.quit(),
      pubClient.quit(),
      subClient.quit(),
      busSub.quit(),
    ]);
    process.exit(0);
  };
  process.on("SIGTERM", () => void shutdown());
  process.on("SIGINT", () => void shutdown());
}

main().catch(async (err) => {
  console.error("[@stw/realtime] fatal", err);
  await captureRealtimeFatal(err);
  process.exit(1);
});
