import Link from "next/link";

export function SortableTh({
  label,
  column,
  currentSort,
  currentDir,
  searchParams,
  basePath,
  align = "left",
  className = "",
}: {
  label: string;
  column: string;
  currentSort?: string;
  currentDir?: string;
  searchParams: Record<string, string | undefined>;
  basePath: string;
  align?: "left" | "right";
  className?: string;
}) {
  const isActive = currentSort === column;
  const nextDir: "asc" | "desc" =
    isActive && currentDir === "asc" ? "desc" : "asc";

  const params = new URLSearchParams();
  for (const [k, v] of Object.entries(searchParams)) {
    if (v && k !== "sort" && k !== "dir" && k !== "page") {
      params.set(k, v);
    }
  }
  params.set("sort", column);
  params.set("dir", nextDir);

  const href = `${basePath}?${params.toString()}`;
  const icon = isActive ? (currentDir === "asc" ? "↑" : "↓") : "↕";

  return (
    <th
      className={`p-3 ${align === "right" ? "text-right" : "text-left"} ${className}`}
    >
      <Link
        href={href}
        className={`group inline-flex items-center gap-1.5 select-none transition-colors hover:text-ink ${
          align === "right" ? "flex-row-reverse" : ""
        } ${isActive ? "text-ink font-semibold" : "text-stone"}`}
      >
        <span>{label}</span>
        <span
          aria-hidden="true"
          className={`inline-flex h-4 w-4 items-center justify-center rounded-xs text-[10px] transition-colors ${
            isActive
              ? "bg-rust text-white"
              : "bg-fog/70 text-stone group-hover:bg-fog group-hover:text-ink"
          }`}
        >
          {icon}
        </span>
      </Link>
    </th>
  );
}
