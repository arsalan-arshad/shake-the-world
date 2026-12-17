import type { MetadataRoute } from "next";
import { CONFIG } from "@stw/shared";

/**
 * Dynamic sitemap for public routes.
 * Keep in sync as public pages grow — exclude /admin and /api.
 */
export default function sitemap(): MetadataRoute.Sitemap {
  const base =
    process.env.AUTH_URL?.replace(/\/$/, "") ??
    process.env.NEXTAUTH_URL?.replace(/\/$/, "") ??
    `https://${CONFIG.domains.web}`;

  const lastModified = new Date();

  const paths = [
    "",
    "/sign-in",
    "/vote",
    "/shake",
    "/reveal",
    "/history",
    "/leaderboards",
    "/aftershocks",
    "/spotlight",
    "/season",
    "/friends",
    "/profile",
    "/orbs",
    "/onboarding",
    "/propose",
    "/raid",
    "/boss",
    "/inventory",
    "/big-bang",
    "/relics",
    "/season/archive",
    "/settings",
    "/rules",
    "/terms",
    "/privacy",
    "/age-gate",
    "/offline",
  ] as const;

  const daily = new Set([
    "",
    "/vote",
    "/reveal",
    "/history",
    "/leaderboards",
    "/aftershocks",
    "/spotlight",
    "/season",
    "/raid",
    "/boss",
    "/big-bang",
  ]);
  const high = new Set([
    "/vote",
    "/reveal",
    "/history",
    "/leaderboards",
    "/aftershocks",
    "/spotlight",
    "/season",
    "/profile",
    "/orbs",
    "/raid",
    "/boss",
    "/inventory",
    "/big-bang",
    "/relics",
    "/season/archive",
    "/settings",
    "/rules",
    "/terms",
    "/privacy",
  ]);

  return paths.map((path) => ({
    url: `${base}${path || "/"}`,
    lastModified,
    changeFrequency: daily.has(path) ? "daily" : "weekly",
    priority: path === "" ? 1 : high.has(path) ? 0.9 : 0.7,
  }));
}
