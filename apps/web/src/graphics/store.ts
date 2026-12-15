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
  setQuality: (quality: QualityTier) => void;
  setMode: (mode: GraphicsMode) => void;
  setEpicenterSlug: (slug: string | null) => void;
  setSlopMask: (slopMask: number) => void;
  setSkinKey: (skinKey: string) => void;
  setBossHpRatio: (bossHpRatio: number) => void;
  setBossActive: (bossActive: boolean) => void;
  setTabVisible: (visible: boolean) => void;
};

export const useGraphicsStore = create<GraphicsState>((set) => ({
  quality: detectPreferredTier(),
  mode: "auto",
  epicenterSlug: null,
  slopMask: 0,
  skinKey: "default",
  bossHpRatio: 1,
  bossActive: false,
  tabVisible: typeof document === "undefined" ? true : document.visibilityState === "visible",
  setQuality: (quality) => set({ quality }),
  setMode: (mode) => set({ mode }),
  setEpicenterSlug: (epicenterSlug) => set({ epicenterSlug }),
  setSlopMask: (slopMask) => set({ slopMask }),
  setSkinKey: (skinKey) => set({ skinKey }),
  setBossHpRatio: (bossHpRatio) => set({ bossHpRatio }),
  setBossActive: (bossActive) => set({ bossActive }),
  setTabVisible: (tabVisible) => set({ tabVisible }),
}));
