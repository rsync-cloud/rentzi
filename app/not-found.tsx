import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-[60vh] max-w-2xl flex-col items-start justify-center px-6 py-16">
      <p className="text-xs font-semibold uppercase tracking-widest text-stone">404</p>
      <h1 className="mt-2 text-2xl font-semibold text-ink">Page not found</h1>
      <p className="mt-2 text-sm text-stone">
        The page you requested could not be found.
      </p>
      <div className="mt-6 flex flex-wrap gap-3 text-sm font-medium">
        <Link
          href="/"
          className="rounded-xl bg-bush px-4 py-2.5 text-bone transition-opacity hover:opacity-90"
        >
          Back to home
        </Link>
        <Link
          href="/fleet"
          className="rounded-xl border border-fog px-4 py-2.5 text-ink transition-colors hover:bg-bone/60"
        >
          Browse fleet
        </Link>
      </div>
    </main>
  );
}
