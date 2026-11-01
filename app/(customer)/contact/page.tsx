import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { getBusinessInfoCached } from "@/lib/settings";
import { ContactForm } from "@/components/customer/contact-form";

export const metadata = { title: "Contact" };

export default async function ContactPage() {
  const [business, locations] = await Promise.all([
    getBusinessInfoCached(),
    prisma.location.findMany({
      where: { active: true },
      orderBy: { name: "asc" },
    }),
  ]);

  return (
    <article className="mx-auto max-w-[1200px] px-4 py-12 md:px-6 md:py-16">
      <p className="eyebrow">CONTACT</p>
      <h1 className="mt-3 text-ink">Get in touch.</h1>
      <p className="mt-3 max-w-xl text-stone">
        For the fastest reply, call us. For non-urgent questions, email or use the
        form below.
      </p>

      <div className="mt-10 grid gap-10 md:grid-cols-2">
        <div className="space-y-6">
          {locations.map((loc) => (
            <div key={loc.id}>
              <p className="eyebrow">{loc.name.toUpperCase()}</p>
              {loc.address && (
                <p className="mt-2 text-sm text-stone">{loc.address}</p>
              )}
              {loc.phone && (
                <a
                  href={`tel:${loc.phone.replace(/\s/g, "")}`}
                  className="mt-1 inline-block text-sm text-stone hover:text-rust"
                >
                  {loc.phone}
                </a>
              )}
              <Link
                href={`/locations/${loc.name.toLowerCase()}`}
                className="mt-1 block text-xs text-rust hover:underline"
              >
                View on map &rarr;
              </Link>
            </div>
          ))}

          {business.email && (
            <div>
              <p className="eyebrow">EMAIL</p>
              <a
                href={`mailto:${business.email}`}
                className="mt-2 inline-block text-sm text-stone hover:text-rust"
              >
                {business.email}
              </a>
            </div>
          )}

          {business.phone && (
            <div>
              <p className="eyebrow">GENERAL</p>
              <a
                href={`tel:${business.phone.replace(/\s/g, "")}`}
                className="mt-2 inline-block text-sm text-stone hover:text-rust"
              >
                {business.phone}
              </a>
            </div>
          )}
        </div>

        <ContactForm />
      </div>
    </article>
  );
}
