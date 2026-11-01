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
      <body className="bg-bone text-ink">
        <div className="mx-auto flex min-h-dvh max-w-xl flex-col items-center justify-center px-4 py-16 text-center">
          <p className="text-xs font-semibold uppercase tracking-[0.08em] text-rust">
            SOMETHING WENT WRONG
          </p>
          <h1 className="mt-3 font-serif text-2xl font-semibold">
            We&apos;ve hit a snag.
          </h1>
          <p className="mt-3 text-sm text-stone">
            The error has been logged. If this keeps happening, contact us at
            hello@ferndrive.co.nz and reference the code below.
          </p>
          {error.digest && (
            <p className="mt-4 font-mono text-xs text-stone">
              Reference: {error.digest}
            </p>
          )}
          <div className="mt-8 flex gap-3">
            <button
              onClick={reset}
              className="rounded-sm bg-rust px-5 py-2.5 text-sm font-medium text-white hover:bg-rust-dark"
            >
              Try again
            </button>
            <a
              href="/"
              className="rounded-sm border border-ink px-5 py-2.5 text-sm font-medium text-ink hover:bg-ink hover:text-bone"
            >
              Back to home
            </a>
          </div>
        </div>
      </body>
    </html>
  );
}
