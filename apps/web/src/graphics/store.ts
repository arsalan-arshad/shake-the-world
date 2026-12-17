"use client";

import { create } from "zustand";
import type { QualityTier } from "./quality";
import { detectPreferredTier } from "./quality";

type GraphicsMode = "auto" | "webgl" | "lite";

type GraphicsState = {
  quality: QualityTier;
  mode: GraphicsMode;
  /** Epicenter city slug for future camera focus (Phase 6). */
  epicenterSlug: string | null;
  /** 0..1 slop mask strength from /api/boss. */
  slopMask: number;
  /** Planet skin key: default | potato | pink_sky | hats */
  skinKey: string;
  /** Boss HP ratio for orbiting Algorithm mesh. */
  bossHpRatio: number;
  bossActive: boolean;
  tabVisible: boolean;
  /** Active quake FX (from stw:quake). */
  quakeAmp: number;
  quakeStartedAt: number;
  quakeDurationMs: number;
  bloomBoost: number;
  setQuality: (quality: QualityTier) => void;
  setMode: (mode: GraphicsMode) => void;
  setEpicenterSlug: (slug: string | null) => void;
  setSlopMask: (slopMask: number) => void;
  setSkinKey: (skinKey: string) => void;
  setBossHpRatio: (bossHpRatio: number) => void;
  setBossActive: (bossActive: boolean) => void;
  setTabVisible: (visible: boolean) => void;
  triggerQuake: (opts: {
    amp: number;
    durationMs: number;
    epicenterSlug?: string | null;
  }) => void;
  clearQuake: () => void;
};

export const useGraphicsStore = create<GraphicsState>((set) => ({
  quality: detectPreferredTier(),
  mode: "auto",
  epicenterSlug: null,
  slopMask: 0,
  skinKey: "default",
  bossHpRatio: 1,
  bossActive: false,
  tabVisible:
    typeof document === "undefined"
      ? true
      : document.visibilityState === "visible",
  quakeAmp: 0,
  quakeStartedAt: 0,
  quakeDurationMs: 0,
  bloomBoost: 0,
  setQuality: (quality) => set({ quality }),
  setMode: (mode) => set({ mode }),
  setEpicenterSlug: (epicenterSlug) => set({ epicenterSlug }),
  setSlopMask: (slopMask) => set({ slopMask }),
  setSkinKey: (skinKey) => set({ skinKey }),
  setBossHpRatio: (bossHpRatio) => set({ bossHpRatio }),
  setBossActive: (bossActive) => set({ bossActive }),
  setTabVisible: (tabVisible) => set({ tabVisible }),
  triggerQuake: ({ amp, durationMs, epicenterSlug }) =>
    set({
      quakeAmp: Math.min(1, Math.max(0, amp)),
      quakeStartedAt: performance.now(),
      quakeDurationMs: Math.max(400, durationMs),
      bloomBoost: Math.min(1, Math.max(0.2, amp)),
      ...(epicenterSlug !== undefined ? { epicenterSlug } : {}),
    }),
  clearQuake: () =>
    set({
      quakeAmp: 0,
      quakeStartedAt: 0,
      quakeDurationMs: 0,
      bloomBoost: 0,
    }),
}));
