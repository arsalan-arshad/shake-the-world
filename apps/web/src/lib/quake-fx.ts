"use client";

import { useEffect, useRef, useState } from "react";
import type { Socket } from "socket.io-client";
import type { QuakeFxPayload } from "@stw/shared";
import { SERVER_EVENTS, createRealtimeSocket } from "@/lib/realtime";

export const QUAKE_WINDOW_EVENT = "stw:quake";

export function dispatchQuakeFx(payload: QuakeFxPayload) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(
    new CustomEvent(QUAKE_WINDOW_EVENT, { detail: payload }),
  );
}

/** Subscribe to `stw:quake` CustomEvents (Phase 3 R3F listens here). */
export function useQuakeWindowEvent(
  handler: (payload: QuakeFxPayload) => void,
) {
  const handlerRef = useRef(handler);
  handlerRef.current = handler;

  useEffect(() => {
    const onEvent = (e: Event) => {
      const detail = (e as CustomEvent<QuakeFxPayload>).detail;
      if (detail) handlerRef.current(detail);
    };
    window.addEventListener(QUAKE_WINDOW_EVENT, onEvent);
    return () => window.removeEventListener(QUAKE_WINDOW_EVENT, onEvent);
  }, []);
}

/**
 * Live quake FX: Socket.io `quake:reveal` + optional poll of reveal API.
 * Also re-dispatches as `stw:quake` for planet listeners.
 */
export function useQuakeFx(opts?: {
  roundId?: string | null;
  pollMs?: number;
}) {
  const [fx, setFx] = useState<QuakeFxPayload | null>(null);
  const [source, setSource] = useState<"socket" | "api" | null>(null);
  const socketRef = useRef<Socket | null>(null);

  useEffect(() => {
    const apply = (payload: QuakeFxPayload, from: "socket" | "api") => {
      setFx(payload);
      setSource(from);
      dispatchQuakeFx(payload);
    };

    const socket = createRealtimeSocket();
    socketRef.current = socket;
    const onReveal = (payload: QuakeFxPayload) => apply(payload, "socket");
    socket.on(SERVER_EVENTS.quakeReveal, onReveal);

    let cancelled = false;
    async function poll() {
      const id = opts?.roundId ?? "latest";
      try {
        const res = await fetch(`/api/rounds/${id}/reveal`);
        if (!res.ok) return;
        const data = (await res.json()) as { fx?: QuakeFxPayload };
        if (!cancelled && data.fx) apply(data.fx, "api");
      } catch {
        /* ignore */
      }
    }

    void poll();
    const pollMs = opts?.pollMs ?? 15_000;
    const timer = setInterval(() => void poll(), pollMs);

    return () => {
      cancelled = true;
      clearInterval(timer);
      socket.off(SERVER_EVENTS.quakeReveal, onReveal);
      socket.disconnect();
      socketRef.current = null;
    };
  }, [opts?.roundId, opts?.pollMs]);

  return { fx, source };
}
