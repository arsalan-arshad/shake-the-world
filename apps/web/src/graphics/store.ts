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
  tabVisible: boolean;
  setQuality: (quality: QualityTier) => void;
  setMode: (mode: GraphicsMode) => void;
  setEpicenterSlug: (slug: string | null) => void;
  setTabVisible: (visible: boolean) => void;
  /** Resolved render path after mode + WebGL capability. */
  preferLite: (webglOk: boolean) => boolean;
};

export const useGraphicsStore = create<GraphicsState>((set, get) => ({
  quality: detectPreferredTier(),
  mode: "auto",
  epicenterSlug: null,
  tabVisible: typeof document === "undefined" ? true : document.visibilityState === "visible",
  setQuality: (quality) => set({ quality }),
  setMode: (mode) => set({ mode }),
  setEpicenterSlug: (epicenterSlug) => set({ epicenterSlug }),
  setTabVisible: (tabVisible) => set({ tabVisible }),
  preferLite: (webglOk) => {
    const { mode } = get();
    if (mode === "lite") return true;
    if (mode === "webgl") return !webglOk;
    return !webglOk;
  },
}));
