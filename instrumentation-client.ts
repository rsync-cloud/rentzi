// Client-side Sentry initialization.
// Next.js 15 auto-loads this file. Since withSentryConfig doesn't work in
// this project's pnpm/Node 24 setup (interop issue), this is the ONLY
// place client Sentry is initialized. Do not duplicate in another file.

import * as Sentry from "@sentry/nextjs";

const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN;
const enabled = process.env.NODE_ENV === "production" && !!dsn;

Sentry.init({
  dsn,
  enabled,
  environment: process.env.NODE_ENV,
  release: process.env.NEXT_PUBLIC_VERCEL_GIT_COMMIT_SHA,

  integrations: [
    Sentry.replayIntegration({
      maskAllText: true,
      blockAllMedia: false,
    }),
  ],

  // 5% of requests traced in production. Enough for latency percentiles,
  // not enough to burn the free tier's 10M spans/month.
  tracesSampleRate: 0.05,

  // Replays: never sample on session, always record when an error fires.
  // Free tier gives 50 replays/month - this uses them only when useful.
  replaysSessionSampleRate: 0,
  replaysOnErrorSampleRate: 1.0,

  // Reduce PII sent to Sentry (matches the wizard's recommended defaults
  // but keeps user emails in error context where needed for support).
  dataCollection: {
    userInfo: false,
    graphQL: { document: false, variables: false },
    genAI: { inputs: false, outputs: false },
    databaseQueryData: false,
    queues: false,
    httpBodies: [],
    httpHeaders: { deny: ["forwarded", "-ip", "remote-", "via", "-user", "authorization", "cookie"] },
    cookies: { deny: ["forwarded", "-ip", "remote-", "via", "-user"] },
    urlQueryParams: { deny: ["forwarded", "-ip", "remote-", "via", "-user", "token"] },
  },
});

// Required for Next.js 15 router transition tracing.
export const onRouterTransitionStart = Sentry.captureRouterTransitionStart;
