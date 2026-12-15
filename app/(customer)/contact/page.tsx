export const dynamic = "force-dynamic";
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
    <article className="mx-auto max-w-[1520px] px-4 py-12 sm:px-6 lg:px-12 md:py-16">
      <header className="mb-10">
        <p className="eyebrow">CONTACT</p>
        <h1 className="mt-2 text-ink">Get in touch.</h1>
        <p className="mt-3 max-w-xl text-sm leading-relaxed text-stone md:text-base">
          For the fastest reply, call us. For non-urgent questions, email or send
          a message using the form.
        </p>
      </header>

      <div className="grid gap-8 md:grid-cols-[1fr_1.15fr] md:items-start">
        <div className="space-y-4">
          {locations.map((loc) => (
            <div
              key={loc.id}
              className="rounded-2xl border border-fog bg-white p-5 shadow-2xs"
            >
              <p className="eyebrow text-bush">{loc.name.toUpperCase()} BRANCH</p>
              {loc.address && (
                <p className="mt-2 text-sm font-medium text-ink">{loc.address}</p>
              )}
              <div className="mt-3 flex flex-wrap items-center gap-4 text-xs">
                {loc.phone && (
                  <a
                    href={`tel:${loc.phone.replace(/\s/g, "")}`}
                    className="font-semibold text-stone transition-colors hover:text-rust"
                  >
                    {loc.phone}
                  </a>
                )}
                <Link
                  href={`/locations/${loc.name.toLowerCase()}`}
                  className="font-semibold text-rust hover:underline"
                >
                  Branch details &amp; map &rarr;
                </Link>
              </div>
            </div>
          ))}

          {(business.email || business.phone) && (
            <div className="rounded-2xl border border-fog bg-white p-5 shadow-2xs">
              <p className="eyebrow text-stone">DIRECT DESK</p>
              <div className="mt-3 space-y-2 text-sm">
                {business.email && (
                  <div>
                    <span className="text-xs text-stone">Email: </span>
                    <a
                      href={`mailto:${business.email}`}
                      className="font-semibold text-ink transition-colors hover:text-rust"
                    >
                      {business.email}
                    </a>
                  </div>
                )}
                {business.phone && (
                  <div>
                    <span className="text-xs text-stone">Phone: </span>
                    <a
                      href={`tel:${business.phone.replace(/\s/g, "")}`}
                      className="font-semibold text-ink transition-colors hover:text-rust"
                    >
                      {business.phone}
                    </a>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-fog bg-white p-6 shadow-2xs sm:p-7">
          <p className="eyebrow mb-4 text-bush">SEND A MESSAGE</p>
          <ContactForm />
        </div>
      </div>
    </article>
  );
}
