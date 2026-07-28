import type { NextConfig } from "next";

const securityHeaders = [
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
  { key: "X-XSS-Protection", value: "0" },
];

const nextConfig: NextConfig = {
  serverExternalPackages: ["better-auth", "bullmq", "ioredis"],
  headers: async () =>
    securityHeaders.map((h) => ({
      source: "/(.*)",
      headers: [h],
    })),
};

export default nextConfig;
