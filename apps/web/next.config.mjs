import { resolve } from "node:path";

export default {
  transpilePackages: ["@keyvora/sdk"],
  poweredByHeader: false,
  // TypeScript 7 exposes its compiler through the CLI.
  experimental: { useTypeScriptCli: true },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=()",
          },
          {
            key: "Content-Security-Policy",
            value: "frame-ancestors 'none'; object-src 'none'; base-uri 'self'",
          },
        ],
      },
    ];
  },
  ...(process.env.KEYVORA_CONTAINER === "1"
    ? {
        output: "standalone",
        outputFileTracingRoot: resolve(import.meta.dirname, "../.."),
      }
    : {}),
};
