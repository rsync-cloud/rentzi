export const CATEGORY_TAG_OPTIONS = [
  {
    value: "NONE",
    label: "NONE",
    badgeClass: "",
    bgColor: "",
    textColor: "",
  },
  {
    value: "PREMIUM",
    label: "PREMIUM",
    badgeClass: "bg-[#0B3048] text-white",
    bgColor: "#0B3048",
    textColor: "#FFFFFF",
  },
  {
    value: "MOST POPULAR",
    label: "MOST POPULAR",
    badgeClass: "bg-red-600 text-white",
    bgColor: "#DC2626",
    textColor: "#FFFFFF",
  },
  {
    value: "FUEL EFFICIENT",
    label: "FUEL EFFICIENT",
    badgeClass: "bg-emerald-600 text-white",
    bgColor: "#059669",
    textColor: "#FFFFFF",
  },
  {
    value: "BEST VALUE",
    label: "BEST VALUE",
    badgeClass: "bg-amber-400 text-[#0B3048]",
    bgColor: "#FBBF24",
    textColor: "#0B3048",
  },
  {
    value: "7+ SEATS",
    label: "7+ SEATS",
    badgeClass: "bg-purple-600 text-white",
    bgColor: "#9333EA",
    textColor: "#FFFFFF",
  },
] as const;

export type CategoryTagValue = (typeof CATEGORY_TAG_OPTIONS)[number]["value"];

export type CategoryTagDTO = {
  id: string;
  key: string;
  label: string;
  bgColor: string;
  textColor: string;
  badgeClass: string | null;
  sortOrder: number;
  active: boolean;
  categoryCount?: number;
};

export const TAG_COLOR_PRESETS = [
  { name: "Navy", bgColor: "#0B3048", textColor: "#FFFFFF" },
  { name: "Crimson", bgColor: "#DC2626", textColor: "#FFFFFF" },
  { name: "Emerald", bgColor: "#059669", textColor: "#FFFFFF" },
  { name: "Amber", bgColor: "#FBBF24", textColor: "#0B3048" },
  { name: "Purple", bgColor: "#9333EA", textColor: "#FFFFFF" },
  { name: "Slate", bgColor: "#334155", textColor: "#FFFFFF" },
  { name: "Teal", bgColor: "#0F766E", textColor: "#FFFFFF" },
] as const;

const HEX_COLOR_RE = /^#[0-9A-Fa-f]{6}$/;

export function isValidHexColor(value?: string | null): value is string {
  return typeof value === "string" && HEX_COLOR_RE.test(value.trim());
}

export function normalizeHexColor(value?: string | null, fallback = "#0B3048"): string {
  if (!value) return fallback;
  const trimmed = value.trim();
  return HEX_COLOR_RE.test(trimmed) ? trimmed.toUpperCase() : fallback;
}

export function pickContrastingTextColor(bgHex: string): "#FFFFFF" | "#0B3048" {
  const normalized = normalizeHexColor(bgHex, "#0B3048").slice(1);
  const toLinear = (channel: number) => {
    const s = channel / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  const r = toLinear(parseInt(normalized.slice(0, 2), 16));
  const g = toLinear(parseInt(normalized.slice(2, 4), 16));
  const b = toLinear(parseInt(normalized.slice(4, 6), 16));
  const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return luminance > 0.35 ? "#0B3048" : "#FFFFFF";
}

export function normalizeTagKey(labelOrKey: string): string {
  return labelOrKey
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9+ ]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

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
