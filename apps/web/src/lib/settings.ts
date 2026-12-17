"use client";

export type StwSettings = {
  sound: boolean;
  motion: boolean;
  /** Prefer Lite 2D even if WebGL works. */
  forceLite: boolean;
  /** Include handle on share cards when true. */
  sharePrivate: boolean;
  notifications: boolean;
  /** Product analytics (PostHog). Opt-out stays local. */
  analytics: boolean;
};

const KEY = "stw:settings";

export const DEFAULT_SETTINGS: StwSettings = {
  sound: true,
  motion: true,
  forceLite: false,
  sharePrivate: false,
  notifications: false,
  analytics: true,
};

export function loadSettings(): StwSettings {
  if (typeof window === "undefined") return DEFAULT_SETTINGS;
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return DEFAULT_SETTINGS;
    return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(next: Partial<StwSettings>): StwSettings {
  const merged = { ...loadSettings(), ...next };
  localStorage.setItem(KEY, JSON.stringify(merged));
  window.dispatchEvent(new CustomEvent("stw:settings", { detail: merged }));
  return merged;
}

export function shareCardUrl(
  kind: string,
  opts?: { roundId?: string | null; slug?: string; handle?: string | null },
): string {
  const settings = loadSettings();
  const u = new URL(`/api/og/${kind}`, window.location.origin);
  if (opts?.roundId) u.searchParams.set("roundId", opts.roundId);
  if (opts?.slug) u.searchParams.set("slug", opts.slug);
  if (settings.sharePrivate) {
    u.searchParams.set("private", "1");
    if (opts?.handle) u.searchParams.set("handle", opts.handle);
  }
  return u.toString();
}
