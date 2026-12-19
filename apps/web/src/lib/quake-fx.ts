"use client";

import { useEffect, useRef, useState } from "react";
import type { Socket } from "socket.io-client";
import type { QuakeFxPayload } from "@stw/shared";
import { SERVER_EVENTS, createRealtimeSocket } from "@/lib/realtime";

export const QUAKE_WINDOW_EVENT = "stw:quake";

export type QuakePollStatus = "loading" | "ready" | "empty" | "error";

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
  const [status, setStatus] = useState<QuakePollStatus>("loading");
  const [emptyMessage, setEmptyMessage] = useState<string | null>(null);
  const socketRef = useRef<Socket | null>(null);
  const hasFxRef = useRef(false);

  useEffect(() => {
    hasFxRef.current = false;
    setFx(null);
    setSource(null);
    setStatus("loading");
    setEmptyMessage(null);

    const apply = (payload: QuakeFxPayload, from: "socket" | "api") => {
      hasFxRef.current = true;
      setFx(payload);
      setSource(from);
      setStatus("ready");
      setEmptyMessage(null);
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
        if (cancelled) return;
        if (res.status === 404) {
          const body = (await res.json().catch(() => ({}))) as {
            message?: string;
          };
          if (!hasFxRef.current) {
            setStatus("empty");
            setEmptyMessage(
              body.message ??
                "No revealed shake yet — vote and Shake Hour must finish first.",
            );
          }
          return;
        }
        if (!res.ok) {
          if (!hasFxRef.current) setStatus("error");
          return;
        }
        const data = (await res.json()) as {
          fx?: QuakeFxPayload | null;
          message?: string;
        };
        if (!cancelled && data.fx) apply(data.fx, "api");
        else if (!cancelled && !hasFxRef.current) {
          setStatus("empty");
          setEmptyMessage(
            data.message ??
              "No revealed shake yet — vote and Shake Hour must finish first.",
          );
        }
      } catch {
        if (!cancelled && !hasFxRef.current) setStatus("error");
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

  return { fx, source, status, emptyMessage };
}
