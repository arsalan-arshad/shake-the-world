import type { NextConfig } from "next";
import { withSentryConfig } from "@sentry/nextjs/config";
import withSerwistInit from "@serwist/next";
import { contentSecurityPolicy } from "./src/lib/csp";

const revision = process.env.RAILWAY_GIT_COMMIT_SHA ?? crypto.randomUUID();

const withSerwist = withSerwistInit({
  swSrc: "src/app/sw.ts",
  swDest: "public/sw.js",
  disable: process.env.NODE_ENV === "development",
  cacheOnNavigation: true,
  additionalPrecacheEntries: [
    { url: "/offline", revision },
    { url: "/~offline", revision },
  ],
});

const securityHeaders = [
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=()",
  },
  {
    key: "Strict-Transport-Security",
    value: "max-age=63072000; includeSubDomains; preload",
  },
  {
    key: "Cross-Origin-Opener-Policy",
    value: "same-origin",
  },
  {
    key: "Content-Security-Policy",
    value: contentSecurityPolicy(),
  },
];

const nextConfig: NextConfig = {
  transpilePackages: ["@stw/shared", "@stw/db", "three"],
  output: "standalone",
  poweredByHeader: false,
  serverExternalPackages: ["postgres", "ioredis"],
  // Allow Railway to set POSTHOG_KEY / SENTRY_DSN without NEXT_PUBLIC_ prefix.
  env: {
    NEXT_PUBLIC_SENTRY_DSN:
      process.env.NEXT_PUBLIC_SENTRY_DSN || process.env.SENTRY_DSN || "",
    NEXT_PUBLIC_POSTHOG_KEY:
      process.env.NEXT_PUBLIC_POSTHOG_KEY || process.env.POSTHOG_KEY || "",
    NEXT_PUBLIC_POSTHOG_HOST:
      process.env.NEXT_PUBLIC_POSTHOG_HOST ||
      process.env.POSTHOG_HOST ||
      "https://us.i.posthog.com",
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: securityHeaders,
      },
      {
        source: "/sw.js",
        headers: [
          {
            key: "Cache-Control",
            value: "no-cache, no-store, max-age=0, must-revalidate",
          },
          {
            key: "CDN-Cache-Control",
            value: "no-store",
          },
          {
            key: "Cloudflare-CDN-Cache-Control",
            value: "no-store",
          },
          {
            key: "Service-Worker-Allowed",
            value: "/",
          },
        ],
      },
    ];
  },
};

const withSerwistConfig = withSerwist(nextConfig);

const sentryAuth = Boolean(process.env.SENTRY_AUTH_TOKEN);

export default withSentryConfig(withSerwistConfig, {
  org: process.env.SENTRY_ORG,
  project: process.env.SENTRY_PROJECT,
  authToken: process.env.SENTRY_AUTH_TOKEN,
  silent: true,
  telemetry: false,
  sourcemaps: {
    disable: !sentryAuth,
  },
  widenClientFileUpload: sentryAuth,
});
