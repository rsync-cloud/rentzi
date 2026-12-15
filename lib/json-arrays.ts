export function parseStringArray(raw: unknown): string[] {
  if (Array.isArray(raw)) {
    return raw.map((item) => String(item));
  }
  if (typeof raw !== "string" || !raw.trim()) {
    return [];
  }
  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed.map((item) => String(item));
    }
  } catch {
    // Fallback for comma-separated values if legacy data exists
    return raw
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
  }
  return [];
}

export function serializeStringArray(values: readonly string[] | null | undefined): string {
  if (!values || values.length === 0) {
    return "[]";
  }
  return JSON.stringify(values.map((v) => String(v)));
}
