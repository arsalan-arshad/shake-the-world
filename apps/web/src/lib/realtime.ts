"use client";

import { io, type Socket } from "socket.io-client";
import {
  CLIENT_EVENTS,
  SERVER_EVENTS,
  type WorldSnapshot,
} from "@stw/shared";

export function getRealtimeUrl() {
  return (
    process.env.NEXT_PUBLIC_REALTIME_URL ??
    "http://localhost:4001"
  );
}

async function fetchRealtimeAuthToken(): Promise<string | null> {
  try {
    const res = await fetch("/api/realtime/token", {
      credentials: "same-origin",
      cache: "no-store",
    });
    if (!res.ok) return null;
    const body = (await res.json()) as { token?: string };
    return typeof body.token === "string" ? body.token : null;
  } catch {
    return null;
  }
}

/**
 * Socket.io client with short-lived JWT from GET /api/realtime/token.
 * Auth callback refreshes on each (re)connect so the 60s TTL stays valid.
 */
export function createRealtimeSocket(): Socket {
  return io(getRealtimeUrl(), {
    path: "/socket.io",
    transports: ["websocket", "polling"],
    autoConnect: true,
    auth: (cb) => {
      void fetchRealtimeAuthToken().then((token) => {
        cb(token ? { token } : {});
      });
    },
  });
}

export type { WorldSnapshot };
export { CLIENT_EVENTS, SERVER_EVENTS };
