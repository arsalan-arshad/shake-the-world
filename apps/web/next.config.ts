import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: ["@stw/shared", "@stw/db"],
  output: "standalone",
  serverExternalPackages: ["postgres"],
};

export default nextConfig;
