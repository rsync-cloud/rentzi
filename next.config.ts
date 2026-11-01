import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  outputFileTracingRoot: __dirname,
  images: {
    formats: ["image/avif", "image/webp"],
    remotePatterns: [{ protocol: "https", hostname: "*.supabase.co" }],
  },
  allowedDevOrigins: ["*.ngrok-free.app"],

  async headers() {
    const isProd = process.env.NODE_ENV === "production";

    const common = [
      { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      {
        key: "Permissions-Policy",
        value: "camera=(), microphone=(), geolocation=(self), payment=(self)",
      },
    ];

    if (isProd) {
      common.push({
        key: "Strict-Transport-Security",
        value: "max-age=63072000; includeSubDomains; preload",
      });
    }

    return [
      {
        source: "/((?!admin).*)",
        headers: [...common, { key: "X-Frame-Options", value: "SAMEORIGIN" }],
      },
      {
        source: "/admin/:path*",
        headers: [...common, { key: "X-Frame-Options", value: "DENY" }],
      },
    ];
  },
};

/**
 * Sentry wrap - defensive + interop-safe.
 *
 * Sentry v11 uses ESM-first exports. Under CJS require() in Node 24 + pnpm,
 * withSentryConfig may be at:
 *   - module.withSentryConfig
 *   - module.default.withSentryConfig
 *   - neither (returns a promise, or different shape)
 *
 * We try all shapes. If none work, log and continue without the wrap.
 * The @sentry/nextjs instrumentation hook (instrumentation.ts) still works
 * for basic error capture without the wrap - we just lose source map upload.
 */
function applySentry(config: NextConfig): NextConfig {
  const dsn = process.env.SENTRY_DSN;
  if (!dsn) return config;

  try {
    const mod = require("@sentry/nextjs") as {
      withSentryConfig?: unknown;
      default?: { withSentryConfig?: unknown };
    };
    const withConfig =
      (mod.withSentryConfig as
        | ((c: NextConfig, o: Record<string, unknown>) => NextConfig)
        | undefined) ??
      (mod.default?.withSentryConfig as
        | ((c: NextConfig, o: Record<string, unknown>) => NextConfig)
        | undefined);

    if (typeof withConfig !== "function") {
      console.warn(
        "[next.config] @sentry/nextjs withSentryConfig not accessible - skipping wrap. Error tracking still works via instrumentation.ts; only source map upload is disabled.",
      );
      return config;
    }

    return withConfig(config, {
      silent: true,
      disableLogger: true,
      widenClientFileUpload: false,
      hideSourceMaps: true,
      sourcemaps: { disable: !process.env.SENTRY_AUTH_TOKEN },
    });
  } catch (e) {
    console.warn(
      "[next.config] Sentry wrap failed:",
      (e as Error).message,
      "- continuing without wrap",
    );
    return config;
  }
}

export default applySentry(nextConfig);
