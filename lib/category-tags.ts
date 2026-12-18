export const CATEGORY_TAG_OPTIONS = [
  {
    value: "NONE",
    label: "NONE",
    badgeClass: "",
  },
  {
    value: "PREMIUM",
    label: "PREMIUM",
    badgeClass: "bg-[#0B3048] text-white",
  },
  {
    value: "MOST POPULAR",
    label: "MOST POPULAR",
    badgeClass: "bg-red-600 text-white",
  },
  {
    value: "FUEL EFFICIENT",
    label: "FUEL EFFICIENT",
    badgeClass: "bg-emerald-600 text-white",
  },
  {
    value: "BEST VALUE",
    label: "BEST VALUE",
    badgeClass: "bg-amber-400 text-[#0B3048]",
  },
  {
    value: "7+ SEATS",
    label: "7+ SEATS",
    badgeClass: "bg-purple-600 text-white",
  },
] as const;

export type CategoryTagValue = (typeof CATEGORY_TAG_OPTIONS)[number]["value"];

export function normalizeCategoryTag(tag?: string | null): CategoryTagValue {
  const upper = (tag ?? "NONE").trim().toUpperCase();
  const match = CATEGORY_TAG_OPTIONS.find((opt) => opt.value === upper);
  return match ? match.value : "NONE";
}

export function getCategoryTagBadge(tag?: string | null) {
  const normalized = normalizeCategoryTag(tag);
  if (normalized === "NONE") return null;
  return CATEGORY_TAG_OPTIONS.find((opt) => opt.value === normalized) ?? null;
}

export function formatCategoryNameAllCaps(name?: string | null): string {
  return (name ?? "").trim().toUpperCase();
}
