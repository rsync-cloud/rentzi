"use client";

import * as Sentry from "@sentry/nextjs";
import { useEffect } from "react";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    Sentry.captureException(error);
  }, [error]);

  return (
    <html lang="en-NZ">
      <body className="customer-neu min-h-dvh bg-[#ECEEF3] text-[#0B3048] antialiased dark:bg-[#091E2D] dark:text-[#F2F0EA]">
        <main className="mx-auto flex min-h-dvh max-w-xl flex-col items-center justify-center px-4 py-16 text-center">
          <div className="w-full rounded-3xl border border-black/5 bg-white p-8 shadow-sm dark:border-white/10 dark:bg-[#0F2A3F] sm:p-10">
            <p className="text-xs font-semibold uppercase tracking-[0.12em] text-rust">
              Something went wrong
            </p>
            <h1 className="mt-3 text-2xl font-semibold tracking-tight sm:text-3xl">
              We&apos;ve hit a snag.
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-[#0B3048]/70 dark:text-[#F2F0EA]/70">
              The error has been logged. If this keeps happening, contact us at{" "}
              <a
                href="mailto:hello@rentzi.co.nz"
                className="font-medium underline underline-offset-2 hover:text-rust"
              >
                hello@rentzi.co.nz
              </a>{" "}
              and reference the code below.
            </p>
            {error.digest && (
              <p className="mt-5 inline-block rounded-full bg-[#ECEEF3] px-3.5 py-1.5 font-mono text-xs text-[#0B3048]/80 dark:bg-[#091E2D] dark:text-[#F2F0EA]/80">
                Reference: {error.digest}
              </p>
            )}
            <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
              <button
                onClick={reset}
                className="rounded-full bg-rust px-6 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-rust-dark"
              >
                Try again
              </button>
              <a
                href="/"
                className="rounded-full border border-[#0B3048]/20 px-6 py-2.5 text-sm font-semibold text-[#0B3048] transition-colors hover:bg-[#0B3048] hover:text-white dark:border-white/20 dark:text-[#F2F0EA] dark:hover:bg-[#F2F0EA] dark:hover:text-[#091E2D]"
              >
                Back to home
              </a>
            </div>
          </div>
        </main>
      </body>
    </html>
  );
}
