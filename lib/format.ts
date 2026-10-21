const nzd = new Intl.NumberFormat("en-NZ", {
  style: "currency",
  currency: "NZD",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function formatNZD(cents: number): string {
  return nzd.format(cents / 100);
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
