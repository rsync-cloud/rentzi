export const DEFAULT_PHONE = "+6479291739";

export const BRANCH_DEFAULTS: Record<
  string,
  { address: string; mapUrl: string; phone: string }
> = {
  auckland: {
    address: "122 Lincoln Road, Henderson, Auckland 0610, New Zealand",
    mapUrl: "https://maps.app.goo.gl/JuFWvZvibvyC3fvK9",
    phone: DEFAULT_PHONE,
  },
  hamilton: {
    address: "52 Avalon Drive, Nawton, Hamilton 3200, New Zealand",
    mapUrl: "https://maps.app.goo.gl/vehzVnqtFwrT5CSf6",
    phone: DEFAULT_PHONE,
  },
};

export function getBranchMeta(
  name: string,
  dbAddress?: string | null,
  dbPhone?: string | null,
) {
  const key = name.trim().toLowerCase();
  const preset = BRANCH_DEFAULTS[key];
  const address = dbAddress?.trim() || preset?.address || "";
  const phone = dbPhone?.trim() || preset?.phone || DEFAULT_PHONE;
  const mapUrl =
    preset?.mapUrl ||
    (address
      ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`
      : null);

  return {
    address,
    phone,
    telHref: `tel:${phone.replace(/\s+/g, "")}`,
    mapUrl,
  };
}
