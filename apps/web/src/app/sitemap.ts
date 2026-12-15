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
  ] as const;

  return paths.map((path) => ({
    url: `${base}${path || "/"}`,
    lastModified,
    changeFrequency:
      path === "" ||
      path === "/reveal" ||
      path === "/spotlight" ||
      path === "/season" ||
      path === "/raid"
        ? "daily"
        : "weekly",
    priority:
      path === ""
        ? 1
        : path === "/reveal" ||
            path === "/spotlight" ||
            path === "/season" ||
            path === "/raid"
          ? 0.9
          : 0.7,
  }));
}
