import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin();

const securityHeaders = [
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
  { key: "X-XSS-Protection", value: "0" },
];

const nextConfig: NextConfig = {
  // Production images run the self-contained server bundle (.next/standalone),
  // so the runtime image needs no node_modules install and no dev tooling.
  output: "standalone",
  // The framework version is not something to hand to every visitor.
  poweredByHeader: false,
  experimental: {
    agentUpgrade: "security",
  },
  serverExternalPackages: ["better-auth", "bullmq", "ioredis", "resend"],
  turbopack: {
    root: __dirname,
  },
  headers: async () =>
    securityHeaders.map((h) => ({
      source: "/(.*)",
      headers: [h],
    })),
};

export default withNextIntl(nextConfig);
