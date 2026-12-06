import type { NextConfig } from "next";

import path from "path";

const nextConfig: NextConfig = {
  allowedDevOrigins: ['localhost', '127.0.0.1'],
  // Keep an opt-in production benchmark independent of the live dev output.
  distDir: process.env.ARCHIVE_HYBRID_BUILD === "1" ? ".next-archive-hybrid" : process.env.VORON_PERF_BUILD === "1" ? ".next-voron-perf" : ".next",
  outputFileTracingRoot: path.resolve(__dirname),
  turbopack: {
    root: path.resolve(__dirname),
  },
};

export default nextConfig;
