export function makeVehicleSlug(make: string, model: string, year: number, rego: string): string {
  return `${make}-${model}-${year}-${rego}`
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}
