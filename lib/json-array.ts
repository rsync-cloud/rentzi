export function parseStringArray(val: unknown): string[] {
  if (Array.isArray(val)) {
    return val.filter((x): x is string => typeof x === "string");
  }
  if (typeof val !== "string" || !val.trim()) return [];
  try {
    const parsed = JSON.parse(val);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return val.split(",").map((s) => s.trim()).filter(Boolean);
  }
}

export function serializeStringArray(val: string[] | string | null | undefined): string {
  if (Array.isArray(val)) return JSON.stringify(val);
  if (typeof val === "string") {
    const trimmed = val.trim();
    if (trimmed.startsWith("[")) return trimmed;
    return JSON.stringify(trimmed ? trimmed.split(",").map((s) => s.trim()).filter(Boolean) : []);
  }
  return "[]";
}
