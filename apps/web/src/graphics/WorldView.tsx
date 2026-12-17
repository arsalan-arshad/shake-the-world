"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { useQuakeFx, useQuakeWindowEvent } from "@/lib/quake-fx";
import { CITY_MARKERS } from "./cities";
import { LitePlanet } from "./LitePlanet";
import { QualityControls } from "./QualityControls";
import { detectWebGL } from "./quality";
import { useGraphicsStore } from "./store";
import styles from "./WorldView.module.css";

const PlanetCanvas = dynamic(
  () => import("./PlanetScene").then((m) => m.PlanetCanvas),
  { ssr: false, loading: () => null },
);

export function WorldView() {
  const quality = useGraphicsStore((s) => s.quality);
  const mode = useGraphicsStore((s) => s.mode);
  const setMode = useGraphicsStore((s) => s.setMode);
  const tabVisible = useGraphicsStore((s) => s.tabVisible);
  const setTabVisible = useGraphicsStore((s) => s.setTabVisible);
  const setEpicenterSlug = useGraphicsStore((s) => s.setEpicenterSlug);
  const setSlopMask = useGraphicsStore((s) => s.setSlopMask);
  const setSkinKey = useGraphicsStore((s) => s.setSkinKey);
  const setBossHpRatio = useGraphicsStore((s) => s.setBossHpRatio);
  const setBossActive = useGraphicsStore((s) => s.setBossActive);
  const [webglOk, setWebglOk] = useState(true);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    setWebglOk(detectWebGL());
    try {
      const raw = localStorage.getItem("stw:settings");
      if (raw) {
        const parsed = JSON.parse(raw) as { forceLite?: boolean };
        if (parsed.forceLite) setMode("lite");
      }
    } catch {
      /* ignore */
    }
  }, [setMode]);

  // Phase 10: boss HP / slop / skin uniforms from APIs (no heavy assets)
  useEffect(() => {
    let cancelled = false;
    async function pull() {
      try {
        const [bRes, dRes] = await Promise.all([
          fetch("/api/boss"),
          fetch("/api/dares"),
        ]);
        if (cancelled) return;
        if (bRes.ok) {
          const b = await bRes.json();
          setSlopMask(Number(b.graphics?.slopMask ?? 0));
          if (b.boss) {
            setBossActive(b.boss.status === "active");
            setBossHpRatio(Number(b.boss.hpRatio ?? 0));
          } else {
            setBossActive(false);
          }
        }
        if (dRes.ok) {
          const d = await dRes.json();
          setSkinKey(String(d.activeSkin?.skinKey ?? "default"));
        }
      } catch {
        /* ignore */
      }
    }
    void pull();
    const t = setInterval(() => void pull(), 20_000);
    return () => {
      cancelled = true;
      clearInterval(t);
    };
  }, [setSlopMask, setSkinKey, setBossHpRatio, setBossActive]);

  // Phase 6 + FX polish: socket/API reveal → window event → quake uniforms
  useQuakeFx({ pollMs: 20_000 });
  useQuakeWindowEvent((fx) => {
    const name = fx.epicenter.name?.toLowerCase() ?? "";
    const hit = CITY_MARKERS.find(
      (c) =>
        c.name.toLowerCase() === name ||
        (fx.epicenter.cityId && c.slug === fx.epicenter.cityId),
    );
    const slug = hit?.slug ?? null;
    setEpicenterSlug(slug);
    useGraphicsStore.getState().triggerQuake({
      amp: fx.shakeAmp,
      durationMs: fx.durationMs,
      epicenterSlug: slug,
    });
  });

  useEffect(() => {
    const onVis = () => setTabVisible(document.visibilityState === "visible");
    onVis();
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, [setTabVisible]);

  const usingLite =
    !mounted ||
    mode === "lite" ||
    (mode !== "webgl" && !webglOk);
  const paused = !tabVisible;

  return (
    <div className={styles.root}>
      <div className={styles.stage} aria-hidden={false}>
        {usingLite ? (
          <LitePlanet paused={paused} className={styles.lite} />
        ) : (
          <PlanetCanvas
            quality={quality}
            paused={paused}
            className={styles.canvas}
          />
        )}
      </div>
      <QualityControls usingLite={usingLite} />
    </div>
  );
}
