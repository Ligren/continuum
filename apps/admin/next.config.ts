import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: ["@continuum/shared", "@continuum/api", "@continuum/db"],
  serverExternalPackages: ["bcryptjs"],
};

export default nextConfig;
