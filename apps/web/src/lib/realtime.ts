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

export function createRealtimeSocket(): Socket {
  return io(getRealtimeUrl(), {
    path: "/socket.io",
    transports: ["websocket", "polling"],
    autoConnect: true,
  });
}

export type { WorldSnapshot };
export { CLIENT_EVENTS, SERVER_EVENTS };
