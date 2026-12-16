import type { NextConfig } from "next";

/**
 * Build a Content-Security-Policy string.
 *
 * scope "public":  allows frame-ancestors 'self' (your own pages can embed).
 * scope "admin":   frame-ancestors 'none' (admin can never be embedded).
 *
 * isProd: drops 'unsafe-eval' (needed only for Next.js dev HMR) and adds
 * upgrade-insecure-requests (forces HTTPS on any accidental HTTP link).
 */
function buildCsp(isProd: boolean, scope: "public" | "admin"): string {
  const directives: string[] = [];

  directives.push("default-src 'self'");

  // Scripts: same-origin, inline (Next.js hydration), Stripe. Dev needs eval
  // for HMR (React Refresh injects eval'd code).
  const scriptSrc = ["'self'", "'unsafe-inline'"];
  if (!isProd) scriptSrc.push("'unsafe-eval'");
  scriptSrc.push("https://js.stripe.com", "https://static.cloudflareinsights.com");
  directives.push(`script-src ${scriptSrc.join(" ")}`);

  // Styles: same-origin + inline (Framer Motion inline animations, Tailwind).
  directives.push("style-src 'self' 'unsafe-inline'");

  // Images: same-origin, data: URIs, blob: (canvas), Supabase Storage.
  directives.push("img-src 'self' data: blob: https://rentzi.co.nz https://admin.rentzi.co.nz");

  // Fonts: same-origin (next/font self-hosts Google Fonts).
  directives.push("font-src 'self' data:");

  // Fetch/XHR/WebSocket: same-origin, Supabase (REST + realtime), Stripe API.
  directives.push(
    "connect-src 'self' https://rentzi.co.nz https://admin.rentzi.co.nz https://api.stripe.com https://static.cloudflareinsights.com https://*.sentry.io",
  );

  // Iframes: Stripe Elements UI + Google Maps embeds on locations page.
  // Google Maps free-embed iframe uses maps.google.com (different subdomain
  // from www.google.com - CSP treats each subdomain as a separate origin).
  // Also including maps.googleapis.com for the JS API (not used in free embed,
  // but included defensively for future-proofing).
  directives.push(
    "frame-src 'self' https://js.stripe.com https://hooks.stripe.com https://www.google.com https://maps.google.com https://maps.googleapis.com",
  );

  // Web Workers: same-origin + blob (Sentry replay worker, PDF worker if any).
  directives.push("worker-src 'self' blob:");

  directives.push("manifest-src 'self'");
  directives.push("media-src 'self' https://rentzi.co.nz https://admin.rentzi.co.nz");

  // Block Flash/Java applets entirely (dead tech, but historic XSS vector).
  directives.push("object-src 'none'");

  // Restrict <base> tag injection (prevents relative URL hijacking).
  directives.push("base-uri 'self'");

  // Forms can only submit to same-origin.
  directives.push("form-action 'self'");

  // Who can embed us in an iframe. Admin is stricter.
  directives.push(`frame-ancestors ${scope === "admin" ? "'none'" : "'self'"}`);

  if (isProd) {
    directives.push("upgrade-insecure-requests");
  }

  return directives.join("; ");
}

const nextConfig: NextConfig = {
  webpack: (config) => { config.cache = false; return config; },
  // PDFKit loads its own font files at runtime, not via require().
  // Serverless tracing drops non-JS files, so we mark pdfkit as external
  // and explicitly trace the font metrics. See:
  // https://nextjs.org/docs/app/api-reference/config/next-config-js/serverExternalPackages
  serverExternalPackages: ["pdfkit", "@react-pdf/renderer", "@prisma/client", ".prisma/client"],
  outputFileTracingIncludes: {
    "/api/quotes/**": [
      // AFM data files (metric data for standard fonts)
      "node_modules/pdfkit/js/data/*.afm",
      "node_modules/.pnpm/pdfkit@*/node_modules/pdfkit/js/data/*.afm",
      // Standard font CJS files AND their subdirectory chunks
      // Use **/*.cjs (recursive) so standard-fonts/chunks/*.cjs is included.
      // Without this, Helvetica.cjs requires ./chunks/standardGlyphNames-*.cjs
      // which is not traced and fails with MODULE_NOT_FOUND on Vercel.
      "node_modules/pdfkit/js/standard-fonts/**/*.cjs",
      "node_modules/.pnpm/pdfkit@*/node_modules/pdfkit/js/standard-fonts/**/*.cjs",
    ],
  },

  eslint: { ignoreDuringBuilds: true },
  outputFileTracingRoot: __dirname,
  images: {
    formats: ["image/avif", "image/webp"],
    remotePatterns: [{ protocol: "https", hostname: "rentzi.co.nz" }, { protocol: "https", hostname: "admin.rentzi.co.nz" }],
  },
  allowedDevOrigins: ["*.ngrok-free.app"],

  async headers() {
    const isProd = process.env.NODE_ENV === "production";

    const common = [
      { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      {
        key: "Permissions-Policy",
        value: "camera=(), microphone=(), geolocation=(self), payment=(self \"https://js.stripe.com\" \"https://hooks.stripe.com\")",
      },
    ];

    const isLocalhost =
      (process.env.NEXT_PUBLIC_APP_URL ?? "").includes("localhost") ||
      process.env.NODE_ENV !== "production";

    const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "";
    const isHttpsDomain =
      appUrl.startsWith("https://") && !appUrl.includes("localhost");

      if (isProd && isHttpsDomain) {
        common.push({
          key: "Strict-Transport-Security",
          value: "max-age=63072000; includeSubDomains; preload",
        });
      }
    return [
      {
        source: "/((?!admin).*)",
        headers: [
          ...common,
          // Enforced CSP. If a violation appears in the console, the browser
          // BLOCKS the resource. Test this change carefully in staging before
          // deploying to production.
          {
            key: "Content-Security-Policy",
            value: buildCsp(isProd, "public"),
          },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
        ],
      },
      {
        source: "/admin/:path*",
        headers: [
          ...common,
          {
            key: "Content-Security-Policy",
            value: buildCsp(isProd, "admin"),
          },
          { key: "X-Frame-Options", value: "DENY" },
        ],
      },
    ];
  },
};

/**
 * Sentry wrap - defensive, kept for Phase 11 when Sentry Vercel integration
 * may expose withSentryConfig again, or if we add it via the Vercel dashboard.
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

    if (typeof withConfig !== "function") return config;

    return withConfig(config, {
      silent: true,
      disableLogger: true,
      widenClientFileUpload: false,
      hideSourceMaps: true,
      sourcemaps: { disable: !process.env.SENTRY_AUTH_TOKEN },
    });
  } catch {
    return config;
  }
}

export default applySentry(nextConfig);
