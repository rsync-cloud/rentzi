import { getBusinessInfo } from "@/lib/settings";
import { getBranchMeta, DEFAULT_PHONE } from "@/lib/location-links";

function getBaseUrl(): string {
  return process.env.NEXT_PUBLIC_APP_URL ?? "https://ferndrive.co.nz";
}

async function getOrgInfo() {
  const b = await getBusinessInfo();
  const baseUrl = getBaseUrl();
  return {
    "@type": "Organization" as const,
    "@id": `${baseUrl}/#organization`,
    name: b.name || "FernDrive",
    url: baseUrl,
    email: b.email || undefined,
    telephone: b.phone || DEFAULT_PHONE,
    areaServed: { "@type": "Country", name: "New Zealand" },
    knowsLanguage: ["en-NZ"],
    sameAs: [],
  };
}

export async function buildHomeJsonLd(): Promise<Record<string, unknown>> {
  const baseUrl = getBaseUrl();
  const org = await getOrgInfo();

  return {
    "@context": "https://schema.org",
    "@graph": [
      org,
      {
        "@type": "WebSite",
        "@id": `${baseUrl}/#website`,
        url: baseUrl,
        name: "FernDrive",
        publisher: { "@id": `${baseUrl}/#organization` },
        inLanguage: "en-NZ",
      },
    ],
  };
}

export function buildFaqJsonLd(
  faqs: { q: string; a: string }[],
): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqs.map((f) => ({
      "@type": "Question",
      name: f.q,
      acceptedAnswer: { "@type": "Answer", text: f.a },
    })),
  };
}

type VehicleForJsonLd = {
  make: string;
  model: string;
  year: number;
  slug: string | null;
  rego: string;
  dailyRate: number;
  deposit: number;
  photos: string[];
  description: string | null;
  seats: number;
  doors: number;
  transmission: string;
  fuelType: string;
  category: { name: string; slug: string };
};

type ReviewForJsonLd = { rating: number };

export function buildVehicleJsonLd(
  v: VehicleForJsonLd,
  reviews: ReviewForJsonLd[],
  businessEmail: string,
): Record<string, unknown>[] {
  const baseUrl = getBaseUrl();
  const categoryUrl = `${baseUrl}/fleet/${v.category.slug}`;
  const vehicleUrl = `${baseUrl}/fleet/${v.category.slug}/${v.slug}`;

  const product: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "Product",
    "@id": `${vehicleUrl}#product`,
    name: `${v.make} ${v.model} ${v.year}`,
    sku: v.rego,
    image: v.photos.length > 0 ? v.photos : undefined,
    description:
      v.description ||
      `${v.year} ${v.make} ${v.model} - ${v.seats}-seat ${v.category.name.toLowerCase()} rental available for hire in Auckland and Hamilton, New Zealand.`,
    brand: { "@type": "Brand", name: v.make },
    category: v.category.name,
    additionalProperty: [
      { "@type": "PropertyValue", name: "Seats", value: v.seats },
      { "@type": "PropertyValue", name: "Doors", value: v.doors },
      { "@type": "PropertyValue", name: "Transmission", value: v.transmission },
      { "@type": "PropertyValue", name: "Fuel type", value: v.fuelType },
    ],
    offers: {
      "@type": "Offer",
      "@id": `${vehicleUrl}#offer`,
      url: vehicleUrl,
      priceCurrency: "NZD",
      price: (v.dailyRate / 100).toFixed(2),
      priceSpecification: {
        "@type": "UnitPriceSpecification",
        price: (v.dailyRate / 100).toFixed(2),
        priceCurrency: "NZD",
        unitText: "DAY",
      },
      availability: "https://schema.org/InStock",
      seller: {
        "@type": "Organization",
        name: "FernDrive",
        email: businessEmail || undefined,
      },
    },
  };

  if (reviews.length > 0) {
    const avg = reviews.reduce((s, r) => s + r.rating, 0) / reviews.length;
    product.aggregateRating = {
      "@type": "AggregateRating",
      ratingValue: avg.toFixed(1),
      reviewCount: reviews.length,
      bestRating: 5,
      worstRating: 1,
    };
  }

  const breadcrumbs = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      {
        "@type": "ListItem",
        position: 1,
        name: "Fleet",
        item: `${baseUrl}/fleet`,
      },
      {
        "@type": "ListItem",
        position: 2,
        name: v.category.name,
        item: categoryUrl,
      },
      {
        "@type": "ListItem",
        position: 3,
        name: `${v.make} ${v.model} ${v.year}`,
        item: vehicleUrl,
      },
    ],
  };

  return [product, breadcrumbs];
}

type LocationForJsonLd = {
  name: string;
  address: string | null;
  phone: string | null;
  hoursJson: unknown;
};

export async function buildLocationsJsonLd(
  locations: LocationForJsonLd[],
): Promise<Record<string, unknown>> {
  const baseUrl = getBaseUrl();
  const org = await getOrgInfo();

  return {
    "@context": "https://schema.org",
    "@graph": [
      org,
      ...locations.map((l) => {
        const meta = getBranchMeta(l.name, l.address, l.phone);
        return {
          "@type": "AutoRental",
          "@id": `${baseUrl}/locations/${l.name.toLowerCase()}#autorental`,
          name: `FernDrive ${l.name}`,
          url: `${baseUrl}/locations/${l.name.toLowerCase()}`,
          hasMap: meta.mapUrl || undefined,
          image: `${baseUrl}/opengraph-image`,
          telephone: meta.phone,
          address: meta.address
            ? {
                "@type": "PostalAddress",
                streetAddress: meta.address,
                addressLocality: l.name,
                addressCountry: "NZ",
              }
            : undefined,
          areaServed: { "@type": "City", name: l.name },
          priceRange: "$$",
          parentOrganization: { "@id": `${baseUrl}/#organization` },
        };
      }),
    ],
  };
}
