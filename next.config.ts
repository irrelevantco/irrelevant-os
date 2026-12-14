import type { NextConfig } from "next";
const nextConfig: NextConfig = {
  poweredByHeader: false,
  allowedDevOrigins: ["127.0.0.1"],
  output: "standalone",
  experimental: {
    serverActions: { bodySizeLimit: "4mb" },
    turbopackFileSystemCacheForDev: process.env.IR_DISABLE_DEV_CACHE !== "true",
  },
  outputFileTracingIncludes: {
    "/*": [
      "./data/imports/*.csv",
      "./models/local-agent/*",
      "./modules/cut/*.py",
      "./modules/cut/*.txt",
      "./modules/cut/studio/*.py",
      "./modules/cut/studio/static/*",
    ],
  },
  async headers() {
    return [
      {
        source: "/connect/:path*",
        headers: [
          { key: "Referrer-Policy", value: "strict-origin" },
          { key: "Cache-Control", value: "private, no-store" },
        ],
      },
      {
        source: "/auth/:path*",
        headers: [
          { key: "Referrer-Policy", value: "strict-origin" },
          { key: "Cache-Control", value: "private, no-store" },
        ],
      },
      {
        source: "/((?!api/studio/view$).*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin" },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=()",
          },
          {
            key: "Content-Security-Policy",
            value:
              "default-src 'self'; script-src 'self' 'unsafe-inline'" +
              (process.env.NODE_ENV === "development" ? " 'unsafe-eval'" : "") +
              "; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self' https://accounts.google.com; object-src 'none'",
          },
        ],
      },
    ];
  },
};
export default nextConfig;
