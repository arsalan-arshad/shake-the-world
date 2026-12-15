import type { NextConfig } from "next";
import withSerwistInit from "@serwist/next";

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

const nextConfig: NextConfig = {
  transpilePackages: ["@stw/shared", "@stw/db", "three"],
  output: "standalone",
  serverExternalPackages: ["postgres"],
};

export default withSerwist(nextConfig);
