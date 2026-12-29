import type { NextConfig } from "next";

// The browser calls the analytical backend (FastAPI) at /api on the same origin.
// Deployed (Vercel services), vercel.json routes /api to the FastAPI service, so
// production builds carry no rewrite. In local development only, /api is proxied
// to the FastAPI dev server on 127.0.0.1:8000.
const DEV = process.env.NODE_ENV === "development";

const nextConfig: NextConfig = {
  cacheComponents: true,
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
    return DEV ? [{ source: "/api/:path*", destination: "http://127.0.0.1:8000/api/:path*" }] : [];
  },
};

export default nextConfig;
