import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: ["@stw/shared", "@stw/db", "three"],
  output: "standalone",
  serverExternalPackages: ["postgres"],
};

export default nextConfig;
