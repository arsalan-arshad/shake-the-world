"use client";

import { useEffect, useRef } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import {
  identifyUser,
  initAnalytics,
  syncAnalyticsConsent,
  trackPageview,
} from "@/lib/analytics";

/**
 * Boots PostHog (env-gated) and records App Router pageviews.
 * Identifies authenticated players by id only (no email/name).
 */
export function AnalyticsProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const booted = useRef(false);

  useEffect(() => {
    initAnalytics();
    booted.current = true;
    const onSettings = () => syncAnalyticsConsent();
    window.addEventListener("stw:settings", onSettings);
    return () => window.removeEventListener("stw:settings", onSettings);
  }, []);

  useEffect(() => {
    if (!booted.current) initAnalytics();
    let cancelled = false;
    async function maybeIdentify() {
      try {
        const res = await fetch("/api/me/profile");
        if (!res.ok || cancelled) return;
        const json = (await res.json()) as { me?: { id?: string } };
        if (json.me?.id) identifyUser(json.me.id);
      } catch {
        // signed out or offline — ignore
      }
    }
    void maybeIdentify();
    return () => {
      cancelled = true;
    };
  }, [pathname]);

  useEffect(() => {
    if (!pathname) return;
    if (!booted.current) initAnalytics();
    const qs = searchParams?.toString();
    const path = qs ? `${pathname}?${qs}` : pathname;
    trackPageview(path);
  }, [pathname, searchParams]);

  return <>{children}</>;
}
