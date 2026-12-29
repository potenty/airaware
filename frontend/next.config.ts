import type { NextConfig } from "next";

// The analytical backend (FastAPI) is proxied under /api so the browser only
// ever talks to one origin. AIRAWARE_API points at the backend in deployment.
const API = process.env.AIRAWARE_API ?? "http://127.0.0.1:8000";

const nextConfig: NextConfig = {
  cacheComponents: true,
  // A free-tier backend sleeps when idle and takes up to a minute to wake; let the proxy wait for it.
  experimental: { proxyTimeout: 120_000 },
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async rewrites() {
    return [{ source: "/api/:path*", destination: `${API}/api/:path*` }];
  },
};

export default nextConfig;
