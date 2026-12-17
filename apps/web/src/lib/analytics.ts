"use client";

import posthog from "posthog-js";
import { loadSettings } from "@/lib/settings";

/** Safe property bag — no emails, names, or free-text PII. */
export type AnalyticsProps = Record<
  string,
  string | number | boolean | null | undefined
>;

function posthogKey(): string | undefined {
  return (
    process.env.NEXT_PUBLIC_POSTHOG_KEY ||
    process.env.POSTHOG_KEY ||
    undefined
  );
}

function posthogHost(): string {
  return (
    process.env.NEXT_PUBLIC_POSTHOG_HOST ||
    process.env.POSTHOG_HOST ||
    "https://us.i.posthog.com"
  );
}

export function analyticsConfigured(): boolean {
  return Boolean(posthogKey());
}

export function analyticsAllowed(): boolean {
  if (!analyticsConfigured()) return false;
  if (typeof window === "undefined") return false;
  return loadSettings().analytics !== false;
}

let initialized = false;

/** Init once on the client when a key is present. No-op without env. */
export function initAnalytics(): void {
  if (typeof window === "undefined" || initialized) return;
  const key = posthogKey();
  if (!key) return;

  posthog.init(key, {
    api_host: posthogHost(),
    // Manual pageviews via AnalyticsProvider (Next 15.2 App Router).
    capture_pageview: false,
    capture_pageleave: true,
    persistence: "localStorage+cookie",
    person_profiles: "identified_only",
    // Start opted-in; Settings → Product analytics can opt out.
    opt_out_capturing_by_default: false,
  });

  initialized = true;

  if (!analyticsAllowed()) {
    posthog.opt_out_capturing();
  }
}

export function syncAnalyticsConsent(): void {
  if (!initialized || !analyticsConfigured()) return;
  if (analyticsAllowed()) {
    posthog.opt_in_capturing();
  } else {
    posthog.opt_out_capturing();
  }
}

export function identifyUser(userId: string | null | undefined): void {
  if (!initialized || !analyticsAllowed() || !userId) return;
  posthog.identify(userId);
}

export function resetAnalyticsUser(): void {
  if (!initialized) return;
  posthog.reset();
}

export function trackPageview(path: string): void {
  if (!initialized || !analyticsAllowed()) return;
  posthog.capture("$pageview", { $current_url: path });
}

export function track(event: string, props?: AnalyticsProps): void {
  if (!initialized || !analyticsAllowed()) return;
  posthog.capture(event, props);
}

/** Game event names (stable for dashboards). */
export const AnalyticsEvents = {
  vote: "game_vote",
  shake: "game_shake",
  proof: "game_proof",
  signIn: "game_sign_in",
} as const;
