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
    "/shake",
    "/reveal",
    "/spotlight",
    "/season",
    "/raid",
    "/boss",
    "/inventory",
    "/big-bang",
    "/relics",
    "/season/archive",
    "/settings",
    "/offline",
  ] as const;

  const daily = new Set([
    "",
    "/reveal",
    "/spotlight",
    "/season",
    "/raid",
    "/boss",
    "/big-bang",
  ]);
  const high = new Set([
    "/reveal",
    "/spotlight",
    "/season",
    "/raid",
    "/boss",
    "/inventory",
    "/big-bang",
    "/relics",
    "/season/archive",
    "/settings",
  ]);

  return paths.map((path) => ({
    url: `${base}${path || "/"}`,
    lastModified,
    changeFrequency: daily.has(path) ? "daily" : "weekly",
    priority: path === "" ? 1 : high.has(path) ? 0.9 : 0.7,
  }));
}
