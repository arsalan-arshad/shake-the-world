"use client";

import { useEffect, useRef, useState } from "react";
import type { Socket } from "socket.io-client";
import {
  CLIENT_EVENTS,
  SERVER_EVENTS,
  createRealtimeSocket,
  type WorldSnapshot,
} from "@/lib/realtime";
import styles from "./RealtimeStatus.module.css";

export function RealtimeStatus() {
  const socketRef = useRef<Socket | null>(null);
  const [connected, setConnected] = useState(false);
  const [snap, setSnap] = useState<WorldSnapshot | null>(null);
  const [lastTap, setLastTap] = useState<string | null>(null);

  useEffect(() => {
    const socket = createRealtimeSocket();
    socketRef.current = socket;

    const onConnect = () => {
      setConnected(true);
      socket.emit(CLIENT_EVENTS.presenceJoin, {});
    };
    const onDisconnect = () => setConnected(false);
    const onSnap = (payload: WorldSnapshot) => setSnap(payload);
    const onTap = (payload: { kind?: string }) => {
      setLastTap(payload.kind ?? "tap");
    };

    socket.on("connect", onConnect);
    socket.on("disconnect", onDisconnect);
    socket.on(SERVER_EVENTS.snapshot, onSnap);
    socket.on(SERVER_EVENTS.tapFanout, onTap);

    const ping = setInterval(() => {
      if (socket.connected) socket.emit(CLIENT_EVENTS.ping);
    }, 20_000);

    return () => {
      clearInterval(ping);
      socket.off("connect", onConnect);
      socket.off("disconnect", onDisconnect);
      socket.off(SERVER_EVENTS.snapshot, onSnap);
      socket.off(SERVER_EVENTS.tapFanout, onTap);
      socket.disconnect();
      socketRef.current = null;
    };
  }, []);

  function sendTap(kind: "defend" | "support") {
    socketRef.current?.emit(CLIENT_EVENTS.tap, { kind });
  }

  return (
    <div className={styles.bar} aria-live="polite">
      <span className={connected ? styles.ok : styles.bad}>
        {connected ? "Realtime live" : "Realtime offline"}
      </span>
      <span>
        Online {snap?.presence.online ?? "—"} · Defend{" "}
        {snap?.taps.recentDefend ?? 0} · Support {snap?.taps.recentSupport ?? 0}
      </span>
      {snap?.round.status ? (
        <span>
          Round {snap.round.status}
          {snap.round.dayKey ? ` (${snap.round.dayKey})` : ""}
        </span>
      ) : null}
      <span className={styles.actions}>
        <button type="button" className={styles.btn} onClick={() => sendTap("defend")}>
          Defend
        </button>
        <button type="button" className={styles.btn} onClick={() => sendTap("support")}>
          Support
        </button>
        {lastTap ? <em>last: {lastTap}</em> : null}
      </span>
    </div>
  );
}
