import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: ["@continuum/shared", "@continuum/api", "@continuum/db"],

  // Required for server-only package to work in App Router
  serverExternalPackages: ["bcryptjs"],
};

export default nextConfig;
