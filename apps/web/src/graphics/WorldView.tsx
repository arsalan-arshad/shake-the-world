"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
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
  const tabVisible = useGraphicsStore((s) => s.tabVisible);
  const setTabVisible = useGraphicsStore((s) => s.setTabVisible);
  const [webglOk, setWebglOk] = useState(true);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    setWebglOk(detectWebGL());
  }, []);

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
