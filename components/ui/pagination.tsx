import Link from "next/link";

export function Pagination({
  page,
  pageSize,
  total,
  basePath,
  baseQuery,
}: {
  page: number;
  pageSize: number;
  total: number;
  basePath: string;
  baseQuery: Record<string, string | undefined>;
}) {
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  if (totalPages <= 1) return null;

  function url(p: number) {
    const params = new URLSearchParams();
    for (const [k, v] of Object.entries(baseQuery)) if (v) params.set(k, v);
    params.set("page", String(p));
    return `${basePath}?${params.toString()}`;
  }

  const hasPrev = page > 1;
  const hasNext = page < totalPages;

  return (
    <nav className="flex items-center justify-between border-t border-fog pt-4 text-xs">
      <p className="text-stone">
        Page <span className="price-mono text-ink">{page}</span> of {totalPages} ·{" "}
        <span className="price-mono text-ink">{total}</span> total
      </p>
      <div className="flex gap-2">
        {hasPrev ? (
          <Link href={url(page - 1)} className="rounded-sm border border-ink px-3 py-1.5 font-medium text-ink hover:bg-ink hover:text-bone">
            ← Previous
          </Link>
        ) : (
          <span className="rounded-sm border border-fog px-3 py-1.5 text-stone/60">← Previous</span>
        )}
        {hasNext ? (
          <Link href={url(page + 1)} className="rounded-sm border border-ink px-3 py-1.5 font-medium text-ink hover:bg-ink hover:text-bone">
            Next →
          </Link>
        ) : (
          <span className="rounded-sm border border-fog px-3 py-1.5 text-stone/60">Next →</span>
        )}
      </div>
    </nav>
  );
}
