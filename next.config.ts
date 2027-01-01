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
  // better-auth is deliberately NOT externalized. External packages are loaded
  // by Node in the react-server layer, where `react` resolves to the
  // react-server build whose hook exports are null. Its client entry
  // (better-auth/react, used by useSession) then shares that one cached module
  // instance with the SSR render of our client components, and every
  // useSession() call during SSR throws "Cannot read properties of null
  // (reading 'useRef')" — which drops the page into client-only rendering and
  // re-issues server actions in a loop. Bundling it keeps the client entry on
  // the client React.
  serverExternalPackages: ["bullmq", "ioredis", "resend"],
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
