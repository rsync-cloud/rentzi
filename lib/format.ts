const nzd = new Intl.NumberFormat("en-NZ", {
  style: "currency",
  currency: "NZD",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function formatNZD(cents: number): string {
  return nzd.format(cents / 100);
}

// For prominent prices - includes "NZD" for international visitors
export function formatNZDWithCode(cents: number): string {
  return `${nzd.format(cents / 100)} NZD`;
}

const nzDate = new Intl.DateTimeFormat("en-NZ", {
  timeZone: "Pacific/Auckland",
  day: "numeric",
  month: "short",
  year: "numeric",
});

export function formatDate(date: Date | string): string {
  return nzDate.format(typeof date === "string" ? new Date(date) : date);
}

export function vehicleSlugOf(v: { make: string; model: string; year: number }): string {
  return `${v.make}-${v.model}-${v.year}`
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

// Render a GST decimal (0.15) as a friendly percent (15%, 12.5%, 8.75%).
// Rounds to 2 decimal places, drops trailing zeros.
export function formatGstRate(rate: number): string {
  const pct = Math.round(rate * 10000) / 100;
  return `${pct}%`;
}
