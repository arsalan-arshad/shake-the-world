"use client";

import { useEffect, useRef } from "react";
import { CITY_MARKERS } from "./cities";

type Props = {
  paused: boolean;
  className?: string;
};

/** 2D canvas fallback — never blocks play when WebGL is unavailable. */
export function LitePlanet({ paused, className }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const angleRef = useRef(0);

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
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (!paused) angleRef.current += dt * 0.25;

      ctx.clearRect(0, 0, w, h);
      const cx = w * 0.5;
      const cy = h * 0.52;
      const r = Math.min(w, h) * 0.32;

      const space = ctx.createRadialGradient(cx, cy * 0.2, 0, cx, cy, Math.max(w, h));
      space.addColorStop(0, "#1a3a5c");
      space.addColorStop(0.45, "#0b1220");
      space.addColorStop(1, "#050a12");
      ctx.fillStyle = space;
      ctx.fillRect(0, 0, w, h);

      for (let i = 0; i < 48; i++) {
        const sx = ((i * 97) % w) + Math.sin(angleRef.current + i) * 2;
        const sy = ((i * 53) % h) * 0.9;
        ctx.fillStyle = `rgba(232,241,255,${0.25 + (i % 5) * 0.1})`;
        ctx.fillRect(sx, sy, 1.5, 1.5);
      }

      const glow = ctx.createRadialGradient(cx, cy, r * 0.8, cx, cy, r * 1.45);
      glow.addColorStop(0, "rgba(126,200,255,0.18)");
      glow.addColorStop(1, "rgba(126,200,255,0)");
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(cx, cy, r * 1.45, 0, Math.PI * 2);
      ctx.fill();

      const body = ctx.createRadialGradient(
        cx - r * 0.35,
        cy - r * 0.4,
        r * 0.1,
        cx,
        cy,
        r,
      );
      body.addColorStop(0, "#2a6a8a");
      body.addColorStop(0.45, "#0a2a4a");
      body.addColorStop(1, "#061220");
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

      CITY_MARKERS.forEach((city, i) => {
        const lon = ((city.lng + 180) / 360 + angleRef.current * 0.08) % 1;
        const lat = (90 - city.lat) / 180;
        const x = cx - r + lon * r * 2;
        const y = cy - r + lat * r * 2;
        const dx = x - cx;
        const dy = y - cy;
        if (dx * dx + dy * dy > r * r * 0.92) return;
        const pulse = 0.55 + 0.45 * Math.sin(now / 400 + i);
        ctx.fillStyle = `rgba(255,210,154,${0.65 + 0.35 * pulse})`;
        ctx.beginPath();
        ctx.arc(x, y, 3.2, 0, Math.PI * 2);
        ctx.fill();
      });

      ctx.restore();

      ctx.strokeStyle = "rgba(126,200,255,0.25)";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();

      raf = requestAnimationFrame(draw);
    };

    raf = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
    };
  }, [paused]);

  return (
    <canvas
      ref={canvasRef}
      className={className}
      aria-label="Shake the World planet (Lite 2D view)"
    />
  );
}
