export const dynamic = "force-dynamic";
import Link from "next/link";
import { redirect } from "next/navigation";
import { requireRead } from "@/lib/auth/guard";
import { getComplianceRows } from "@/lib/admin/maintenance-data";
import { fmtNZ } from "@/lib/nz-time";
import { FieldHint } from "@/components/ui/field-hint";

export const metadata = { title: "Maintenance & compliance" };

type HorizonFilter = "all" | "expired" | "due_soon" | "within_30_days";
type SortColumn =
  | "rego"
  | "vehicle"
  | "location"
  | "odometer"
  | "wof"
  | "regoExpiry"
  | "serviceDue"
  | "inspection"
  | "blocks";
type SortDir = "asc" | "desc";

const VALID_COLUMNS: SortColumn[] = [
  "rego",
  "vehicle",
  "location",
  "odometer",
  "wof",
  "regoExpiry",
  "serviceDue",
  "inspection",
  "blocks",
];

function classifyDateHorizon(
  date: Date | null,
  now: Date,
): "expired" | "due_soon" | "within_30_days" | "ok" {
  if (!date) return "ok";
  const days = Math.ceil((date.getTime() - now.getTime()) / 86_400_000);
  if (days < 0) return "expired";
  if (days <= 7) return "due_soon";
  if (days <= 30) return "within_30_days";
  return "ok";
}

function getRowHorizon(
  dates: Array<Date | null>,
  now: Date,
): "expired" | "due_soon" | "within_30_days" | "ok" {
  const horizons = dates.map((d) => classifyDateHorizon(d, now));
  if (horizons.includes("expired")) return "expired";
  if (horizons.includes("due_soon")) return "due_soon";
  if (horizons.includes("within_30_days")) return "within_30_days";
  return "ok";
}

function buildUrl(params: {
  filter?: HorizonFilter;
  q?: string;
  sort?: string;
  dir?: SortDir;
}) {
  const sp = new URLSearchParams();
  if (params.filter && params.filter !== "all") sp.set("filter", params.filter);
  if (params.q && params.q.trim()) sp.set("q", params.q.trim());
  if (params.sort) sp.set("sort", params.sort);
  if (params.dir) sp.set("dir", params.dir);
  const qs = sp.toString();
  return qs ? `/admin/maintenance?${qs}` : "/admin/maintenance";
}

function DateCell({ date, now }: { date: Date | null; now: Date }) {
  if (!date) return <span className="text-xs text-stone">&mdash;</span>;
  const days = Math.floor((date.getTime() - now.getTime()) / 86_400_000);
  const horizon = classifyDateHorizon(date, now);
  const suffix =
    days < 0 ? ` (${Math.abs(days)}d overdue)` : days <= 30 ? ` (${days}d)` : "";

  const styleClass =
    horizon === "expired"
      ? "rounded-full bg-rose-100 px-2.5 py-0.5 font-semibold text-rose-900"
      : horizon === "due_soon"
        ? "rounded-full bg-amber-100 px-2.5 py-0.5 font-semibold text-amber-900"
        : horizon === "within_30_days"
          ? "rounded-full bg-sky-100/80 px-2.5 py-0.5 font-medium text-sky-900"
          : "font-medium text-ink";

  return (
    <span className={`inline-block whitespace-nowrap text-xs ${styleClass}`}>
      {fmtNZ(date)}
      {suffix}
    </span>
  );
}

export default async function MaintenancePage({
  searchParams,
}: {
  searchParams: Promise<{ filter?: string; q?: string; sort?: string; dir?: string }>;
}) {
  const auth = await requireRead();
  if (!auth.ok) redirect(auth.reason === "unauthenticated" ? "/admin/login" : "/");

  const sp = await searchParams;
  const activeFilter: HorizonFilter =
    sp.filter === "expired" || sp.filter === "due_soon" || sp.filter === "within_30_days"
      ? sp.filter
      : "all";
  const queryText = (sp.q ?? "").trim().toLowerCase();
  const sort: SortColumn = VALID_COLUMNS.includes(sp.sort as SortColumn)
    ? (sp.sort as SortColumn)
    : "vehicle";
  const dir: SortDir = sp.dir === "desc" ? "desc" : "asc";
  const now = new Date();

  const rawRows = await getComplianceRows();

  const enriched = rawRows.map((r) => {
    const horizon = getRowHorizon(
      [r.wofExpiry, r.regoExpiry, r.serviceDueDate, r.inspectionExpiry],
      now,
    );
    return { ...r, horizon };
  });

  const overdueCount = enriched.filter((r) => r.horizon === "expired").length;
  const dueSoonCount = enriched.filter((r) => r.horizon === "due_soon").length;
  const within30Count = enriched.filter(
    (r) => r.horizon === "due_soon" || r.horizon === "within_30_days",
  ).length;

  const filtered = enriched
    .filter((r) => {
      if (activeFilter === "expired" && r.horizon !== "expired") return false;
      if (activeFilter === "due_soon" && r.horizon !== "due_soon") return false;
      if (
        activeFilter === "within_30_days" &&
        !(r.horizon === "due_soon" || r.horizon === "within_30_days")
      ) {
        return false;
      }
      if (queryText) {
        const hay = `${r.rego} ${r.make} ${r.model} ${r.year} ${r.location}`.toLowerCase();
        if (!hay.includes(queryText)) return false;
      }
      return true;
    })
    .sort((a, b) => {
      const mult = dir === "asc" ? 1 : -1;
      switch (sort) {
        case "rego":
          return a.rego.localeCompare(b.rego) * mult;
        case "vehicle":
          return `${a.make} ${a.model}`.localeCompare(`${b.make} ${b.model}`) * mult;
        case "location":
          return a.location.localeCompare(b.location) * mult;
        case "odometer":
          return (a.odometer - b.odometer) * mult;
        case "regoExpiry":
          return ((a.regoExpiry?.getTime() ?? 0) - (b.regoExpiry?.getTime() ?? 0)) * mult;
        case "serviceDue":
          return ((a.serviceDueDate?.getTime() ?? 0) - (b.serviceDueDate?.getTime() ?? 0)) * mult;
        case "inspection":
          return ((a.inspectionExpiry?.getTime() ?? 0) - (b.inspectionExpiry?.getTime() ?? 0)) * mult;
        case "blocks":
          return (a.activeBlockCount - b.activeBlockCount) * mult;
        case "wof":
        default:
          return ((a.wofExpiry?.getTime() ?? 0) - (b.wofExpiry?.getTime() ?? 0)) * mult;
      }
    });

  const filterTabs: { key: HorizonFilter; label: string; count: number; hint: string }[] = [
    {
      key: "all",
      label: "All vehicles",
      count: enriched.length,
      hint: "Shows all active fleet vehicles and their WOF, registration, service, and inspection dates.",
    },
    {
      key: "expired",
      label: "Expired",
      count: overdueCount,
      hint: "Vehicles with at least one compliance or service date already in the past (overdue).",
    },
    {
      key: "due_soon",
      label: "Due soon",
      count: dueSoonCount,
      hint: "Vehicles with a compliance or service date due within the next 7 days.",
    },
    {
      key: "within_30_days",
      label: "Within 30 days",
      count: within30Count,
      hint: "Vehicles with a compliance or service date falling within the next 30 days.",
    },
  ];

  const renderSortTh = (col: SortColumn, label: string, alignRight = false) => {
    const isSorted = sort === col;
    const nextDir: SortDir = isSorted && dir === "asc" ? "desc" : "asc";
    const arrow = isSorted ? (dir === "asc" ? "↑" : "↓") : "↕";
    const href = buildUrl({ filter: activeFilter, q: sp.q, sort: col, dir: nextDir });

    return (
      <th className={`p-3.5 ${alignRight ? "text-right" : ""}`}>
        <Link
          href={href}
          className={`inline-flex items-center gap-1 transition-colors hover:text-ink ${
            isSorted ? "font-bold text-ink" : ""
          }`}
        >
          <span>{label}</span>
          <span className="text-[11px]">{arrow}</span>
        </Link>
      </th>
    );
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4 rounded-3xl border border-fog bg-white p-5 shadow-xs sm:p-6">
        <div>
          <p className="eyebrow text-rust">FLEET</p>
          <h1 className="mt-1 font-display text-2xl font-semibold tracking-tight text-ink md:text-3xl">
            Maintenance &amp; compliance
          </h1>
          <p className="mt-1 text-sm text-stone">
            {enriched.length} active vehicles &middot; Click any vehicle row to update expiries, log service or inspection records, or manage blocks.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-3 py-1 font-semibold text-rose-900">
            {overdueCount} overdue
            <FieldHint text="1 overdue means 1 vehicle has a compliance or service date that has already passed." />
          </span>
          <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-3 py-1 font-semibold text-amber-900">
            {dueSoonCount} due soon
            <FieldHint text="1 due soon means 1 vehicle has a compliance or service date within the next 7 days." />
          </span>
          <span className="inline-flex items-center gap-1 rounded-full bg-bone px-3 py-1 font-semibold text-ink">
            {within30Count} within 30 days
            <FieldHint text="1 within 30 days means 1 vehicle has a compliance or service date within the next 30 days." />
          </span>
        </div>
      </header>

      <section className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-3xl border border-fog bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-stone">
              Service vs. Inspection
            </span>
            <FieldHint text="Service covers scheduled mechanical care (oil, filters, brakes, service-due date/odometer). Inspection covers periodic safety & compliance checks (WOF, COF, inspection expiry)." />
          </div>
          <p className="mt-2 font-display text-base font-semibold text-ink">
            Mechanical service vs. safety inspection
          </p>
          <p className="mt-1 text-xs leading-relaxed text-stone">
            Service maintains mechanical health; Inspection verifies roadworthiness and compliance dates.
          </p>
        </div>

        <div className="rounded-3xl border border-fog bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-stone">
              Due Soon Logic
            </span>
            <FieldHint text="Past dates are Expired (overdue); dates within 7 days are flagged as Due soon for immediate action; dates within 30 days appear under Within 30 days for forward planning." />
          </div>
          <p className="mt-2 font-display text-base font-semibold text-ink">
            7-day urgent &middot; 30-day window
          </p>
          <p className="mt-1 text-xs leading-relaxed text-stone">
            Past date = Expired &middot; Within 7 days = Due soon &middot; Within 30 days = 30-day horizon.
          </p>
        </div>

        <div className="rounded-3xl border border-fog bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-stone">
              Status Counters
            </span>
            <FieldHint text="Summary counters show exact vehicle counts so staff can prioritize urgent compliance items first." />
          </div>
          <p className="mt-2 font-display text-base font-semibold text-ink">
            Live compliance counts
          </p>
          <p className="mt-1 text-xs leading-relaxed text-stone">
            Filter by Expired, Due soon, or Within 30 days, or sort any column below.
          </p>
        </div>
      </section>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-fog bg-white p-3 shadow-xs">
        <div className="flex flex-wrap items-center gap-1.5">
          {filterTabs.map((tab) => {
            const isActive = activeFilter === tab.key;
            const href = buildUrl({ filter: tab.key, q: sp.q, sort, dir });
            return (
              <div key={tab.key} className="inline-flex items-center">
                <Link
                  href={href}
                  className={`rounded-full px-4 py-1.5 text-xs font-semibold transition-colors ${
                    isActive
                      ? "bg-rust text-white shadow-2xs"
                      : "bg-bone text-ink hover:bg-fog/70"
                  }`}
                >
                  {tab.label} ({tab.count})
                </Link>
                <FieldHint text={tab.hint} />
              </div>
            );
          })}
        </div>

        <form method="GET" action="/admin/maintenance" className="flex items-center gap-2">
          {activeFilter !== "all" && <input type="hidden" name="filter" value={activeFilter} />}
          <input type="hidden" name="sort" value={sort} />
          <input type="hidden" name="dir" value={dir} />
          <input
            type="search"
            name="q"
            defaultValue={sp.q ?? ""}
            placeholder="Search rego, make, model, branch…"
            className="rounded-full border border-fog bg-bone/70 px-3.5 py-1.5 text-xs text-ink placeholder:text-stone transition-colors focus:border-rust focus:bg-white focus:outline-none focus:ring-2 focus:ring-rust/25"
          />
          <button
            type="submit"
            className="rounded-full bg-rust px-4 py-1.5 text-xs font-semibold text-white shadow-2xs transition-colors hover:bg-rust-dark"
          >
            Filter
          </button>
        </form>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-3xl border border-fog bg-white px-6 py-14 text-center shadow-xs">
          <h2 className="font-display text-lg font-semibold text-ink">
            No matching vehicles
          </h2>
          <p className="mt-1 text-xs text-stone">
            No vehicles match the selected maintenance filter or search query.
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-3xl border border-fog bg-white shadow-xs">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-fog bg-bone/80 text-[11px] font-semibold uppercase tracking-wider text-stone">
              <tr>
                {renderSortTh("rego", "Rego")}
                {renderSortTh("vehicle", "Vehicle")}
                {renderSortTh("location", "Location")}
                {renderSortTh("odometer", "Odometer")}
                {renderSortTh("wof", "WOF")}
                {renderSortTh("regoExpiry", "Rego expiry")}
                {renderSortTh("serviceDue", "Service due")}
                {renderSortTh("inspection", "Inspection")}
                {renderSortTh("blocks", "Blocks")}
                <th className="p-3.5 text-right">Manage</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-fog/70">
              {filtered.map((r) => (
                <tr
                  key={r.id}
                  className={`transition-colors ${
                    r.horizon === "expired"
                      ? "bg-rose-50/50 hover:bg-rose-50"
                      : r.horizon === "due_soon"
                        ? "bg-amber-50/50 hover:bg-amber-50"
                        : "hover:bg-bone/30"
                  }`}
                >
                  <td className="whitespace-nowrap p-3.5 price-mono text-xs font-semibold text-ink">
                    {r.rego}
                  </td>
                  <td className="whitespace-nowrap p-3.5 font-medium text-ink">
                    <Link
                      href={`/admin/vehicles/${r.id}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="transition-colors hover:text-rust hover:underline"
                    >
                      {r.make} {r.model} <span className="text-xs text-stone">{r.year}</span>
                    </Link>
                  </td>
                  <td className="whitespace-nowrap p-3.5 text-xs text-stone">{r.location}</td>
                  <td className="whitespace-nowrap p-3.5 price-mono text-xs text-stone">
                    {r.odometer.toLocaleString()} km
                  </td>
                  <td className="p-3.5">
                    <DateCell date={r.wofExpiry} now={now} />
                  </td>
                  <td className="p-3.5">
                    <DateCell date={r.regoExpiry} now={now} />
                  </td>
                  <td className="p-3.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <DateCell date={r.serviceDueDate} now={now} />
                      {r.serviceDueOdometer !== null && r.serviceDueOdometer !== undefined && (
                        <span className="rounded-full bg-bone px-2 py-0.5 price-mono text-[11px] font-medium text-stone whitespace-nowrap">
                          {r.serviceDueOdometer.toLocaleString()} km
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="p-3.5">
                    <DateCell date={r.inspectionExpiry} now={now} />
                  </td>
                  <td className="whitespace-nowrap p-3.5">
                    {r.activeBlockCount > 0 ? (
                      <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-amber-900">
                        {r.activeBlockCount} block{r.activeBlockCount === 1 ? "" : "s"}
                      </span>
                    ) : (
                      <span className="text-xs text-stone">&mdash;</span>
                    )}
                  </td>
                  <td className="whitespace-nowrap p-3.5 text-right">
                    <Link
                      href={`/admin/maintenance/${r.id}`}
                      className="rounded-full border border-fog bg-bone px-3.5 py-1.5 text-xs font-semibold text-rust transition-colors hover:border-rust hover:bg-rust hover:text-white"
                    >
                      Manage &rarr;
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <p className="text-xs text-stone">
        WOF, rego, service, and inspection dates are managed per vehicle. Blocks exclude the vehicle from bookings and appear on the calendar.
      </p>
    </div>
  );
}
