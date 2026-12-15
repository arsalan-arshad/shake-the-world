export type QualityTier = "high" | "mid" | "low";

export type QualitySettings = {
  dpr: [number, number] | number;
  planetSegments: number;
  atmosphere: boolean;
  bloom: boolean;
  cityPointSize: number;
  shadows: boolean;
  antialias: boolean;
};

export const QUALITY_SETTINGS: Record<QualityTier, QualitySettings> = {
  high: {
    dpr: [1, 2],
    planetSegments: 96,
    atmosphere: true,
    bloom: true,
    cityPointSize: 0.045,
    shadows: false,
    antialias: true,
  },
  mid: {
    dpr: [1, 1.5],
    planetSegments: 64,
    atmosphere: true,
    bloom: false,
    cityPointSize: 0.04,
    shadows: false,
    antialias: true,
  },
  low: {
    dpr: 1,
    planetSegments: 40,
    atmosphere: false,
    bloom: false,
    cityPointSize: 0.035,
    shadows: false,
    antialias: false,
  },
};

export function detectPreferredTier(): QualityTier {
  if (typeof window === "undefined") return "mid";
  const cores = navigator.hardwareConcurrency ?? 4;
  const mem = (navigator as Navigator & { deviceMemory?: number }).deviceMemory;
  const coarse = window.matchMedia?.("(pointer: coarse)")?.matches ?? false;
  if (cores <= 4 || (mem !== undefined && mem <= 4) || coarse) return "low";
  if (cores <= 8 || (mem !== undefined && mem <= 8)) return "mid";
  return "high";
}

export function detectWebGL(): boolean {
  if (typeof document === "undefined") return false;
  try {
    const canvas = document.createElement("canvas");
    return !!(
      canvas.getContext("webgl2") ||
      canvas.getContext("webgl") ||
      canvas.getContext("experimental-webgl")
    );
  } catch {
    return false;
  }
}
