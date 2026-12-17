"use client";

import { useEffect, useRef } from "react";
import { CITY_MARKERS } from "./cities";
import { useGraphicsStore } from "./store";
import { loadSettings } from "@/lib/settings";

type Props = {
  paused: boolean;
  className?: string;
};

const SKIN_TINT: Record<string, [string, string, string]> = {
  default: ["#2a6a8a", "#0a2a4a", "#04050D"],
  potato: ["#8a6a3a", "#4a3018", "#1a1008"],
  pink_sky: ["#8a4a7a", "#3a1a4a", "#120818"],
  hats: ["#3a7a6a", "#0a3a3a", "#061818"],
};

/** 2D canvas fallback — never blocks play when WebGL is unavailable. */
export function LitePlanet({ paused, className }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const angleRef = useRef(0);
  const epicenterSlug = useGraphicsStore((s) => s.epicenterSlug);
  const slopMask = useGraphicsStore((s) => s.slopMask);
  const skinKey = useGraphicsStore((s) => s.skinKey);
  const bossActive = useGraphicsStore((s) => s.bossActive);
  const bossHpRatio = useGraphicsStore((s) => s.bossHpRatio);
  const quakeAmp = useGraphicsStore((s) => s.quakeAmp);
  const quakeStartedAt = useGraphicsStore((s) => s.quakeStartedAt);
  const quakeDurationMs = useGraphicsStore((s) => s.quakeDurationMs);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let raf = 0;
    let last = performance.now();

    const resize = () => {
      const parent = canvas.parentElement;
      const w = parent?.clientWidth ?? 640;
      const h = parent?.clientHeight ?? 640;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    window.addEventListener("resize", resize);

    const draw = (now: number) => {
      const parent = canvas.parentElement;
      const w = parent?.clientWidth ?? 640;
      const h = parent?.clientHeight ?? 640;
      const motion = loadSettings().motion;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (!paused && motion) angleRef.current += dt * 0.25;

      ctx.clearRect(0, 0, w, h);
      const cx = w * 0.5;
      const cy = h * 0.52;
      const r = Math.min(w, h) * 0.32;

      const space = ctx.createRadialGradient(cx, cy * 0.2, 0, cx, cy, Math.max(w, h));
      space.addColorStop(0, skinKey === "pink_sky" ? "#3a1a3c" : "#122848");
      space.addColorStop(0.45, "#080c18");
      space.addColorStop(1, "#04050D");
      ctx.fillStyle = space;
      ctx.fillRect(0, 0, w, h);

      for (let i = 0; i < 64; i++) {
        const sx = ((i * 97) % w) + Math.sin(angleRef.current + i) * 2;
        const sy = ((i * 53) % h) * 0.9;
        ctx.fillStyle = `rgba(232,241,255,${0.22 + (i % 5) * 0.1})`;
        ctx.fillRect(sx, sy, 1.5, 1.5);
      }

      const glow = ctx.createRadialGradient(cx, cy, r * 0.75, cx, cy, r * 1.55);
      glow.addColorStop(0, "rgba(70,160,255,0.22)");
      glow.addColorStop(0.55, "rgba(124,92,255,0.08)");
      glow.addColorStop(1, "rgba(70,160,255,0)");
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(cx, cy, r * 1.55, 0, Math.PI * 2);
      ctx.fill();

      const tint = SKIN_TINT[skinKey] ?? SKIN_TINT.default!;
      const body = ctx.createRadialGradient(
        cx - r * 0.35,
        cy - r * 0.4,
        r * 0.1,
        cx,
        cy,
        r,
      );
      body.addColorStop(0, tint[0]);
      body.addColorStop(0.45, tint[1]);
      body.addColorStop(1, tint[2]);
      ctx.fillStyle = body;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.clip();

      for (let i = 0; i < 7; i++) {
        const lx = cx + Math.sin(angleRef.current * 0.7 + i * 1.1) * r * 0.55;
        const ly = cy + Math.cos(angleRef.current * 0.5 + i * 0.9) * r * 0.4;
        ctx.fillStyle = "rgba(26,74,58,0.85)";
        ctx.beginPath();
        ctx.ellipse(lx, ly, r * 0.22, r * 0.12, i, 0, Math.PI * 2);
        ctx.fill();
      }

      // Slop haze overlay
      if (slopMask > 0.02) {
        ctx.fillStyle = `rgba(90,70,40,${0.15 + slopMask * 0.35})`;
        ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
      }

      CITY_MARKERS.forEach((city, i) => {
        const lon = ((city.lng + 180) / 360 + angleRef.current * 0.08) % 1;
        const lat = (90 - city.lat) / 180;
        const x = cx - r + lon * r * 2;
        const y = cy - r + lat * r * 2;
        const dx = x - cx;
        const dy = y - cy;
        if (dx * dx + dy * dy > r * r * 0.92) return;
        const isEpicenter = epicenterSlug === city.slug;
        const pulse = 0.55 + 0.45 * Math.sin(now / 400 + i);
        const size = isEpicenter ? 6 + pulse * 2.4 : 3.4;
        ctx.fillStyle = isEpicenter
          ? `rgba(255,110,60,${0.8 + 0.2 * pulse})`
          : `rgba(255,200,90,${0.7 + 0.3 * pulse})`;
        ctx.beginPath();
        ctx.arc(x, y, size, 0, Math.PI * 2);
        ctx.fill();
        if (isEpicenter) {
          ctx.strokeStyle = "rgba(255,200,90,0.75)";
          ctx.lineWidth = 1.75;
          ctx.beginPath();
          ctx.arc(x, y, size + 5 + pulse * 3.5, 0, Math.PI * 2);
          ctx.stroke();
        }
      });

      const qAge =
        quakeStartedAt > 0
          ? (now - quakeStartedAt) / Math.max(1, quakeDurationMs)
          : 1;
      const qEnv = quakeAmp * Math.max(0, 1 - qAge);
      if (qEnv > 0.02) {
        for (let ring = 0; ring < 3; ring++) {
          const rr = r * (0.25 + qAge * 0.9 + ring * 0.12);
          ctx.strokeStyle = `rgba(255,110,60,${0.42 * qEnv * (1 - ring * 0.25)})`;
          ctx.lineWidth = 2.25;
          ctx.beginPath();
          ctx.arc(cx, cy, rr, 0, Math.PI * 2);
          ctx.stroke();
        }
      }

      ctx.restore();

      ctx.strokeStyle = "rgba(70,160,255,0.35)";
      ctx.lineWidth = 1.75;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();

      // Orbiting Algorithm boss ring (Lite stand-in)
      if (bossActive) {
        const br = r * 1.22;
        const bx = cx + Math.cos(angleRef.current * 1.4) * br;
        const by = cy + Math.sin(angleRef.current * 1.4) * br * 0.55;
        ctx.fillStyle = `rgba(200,80,90,${0.45 + 0.4 * bossHpRatio})`;
        ctx.beginPath();
        ctx.arc(bx, by, 6 + bossHpRatio * 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "rgba(255,180,180,0.5)";
        ctx.beginPath();
        ctx.arc(cx, cy, br, 0, Math.PI * 2);
        ctx.stroke();
      }

      raf = requestAnimationFrame(draw);
    };

    raf = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
    };
  }, [
    paused,
    epicenterSlug,
    slopMask,
    skinKey,
    bossActive,
    bossHpRatio,
    quakeAmp,
    quakeStartedAt,
    quakeDurationMs,
  ]);

  return (
    <canvas
      ref={canvasRef}
      className={className}
      aria-label="Shake the World planet (Lite 2D view)"
    />
  );
}
