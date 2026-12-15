export const dynamic = "force-dynamic";
import Link from "next/link";
import { Underline } from "@/components/brand/underline";

export const metadata = { title: "About" };

export default function AboutPage() {
  return (
    <article className="mx-auto max-w-[1520px] px-4 py-12 sm:px-6 lg:px-12 md:py-16">
      <header className="max-w-3xl">
        <p className="eyebrow">ABOUT</p>
        <h1 className="relative mt-2 text-ink">
          A small fleet with a{" "}
          <span className="relative inline-block">
            <em className="font-display italic">long</em>
            <Underline className="absolute -bottom-2 left-0 h-3 w-full text-rust" />
          </span>{" "}
          view.
        </h1>
      </header>

      <div className="mt-10 grid gap-8 md:grid-cols-12 md:items-start">
        <div className="space-y-5 rounded-2xl border border-fog bg-white p-6 shadow-2xs sm:p-8 md:col-span-8">
          <p className="text-base font-medium leading-relaxed text-ink sm:text-lg">
            Rentzi is a New Zealand-owned car rental business, based in
            Auckland and Hamilton. We run a fixed fleet you can book online, and
            a sourcing desk for everything else - people movers, utes, EVs,
            long-term leases.
          </p>
          <p className="text-sm leading-relaxed text-stone">
            We started Rentzi because renting a car in New Zealand was more
            complicated than it needed to be. Hidden fees, opaque insurance
            tiers, an extra charge for the second driver. We stripped it back:
            what you see on the booking page is what you pay. GST is included.
            One-way between our two locations is a flat $75, not a surprise.
          </p>
          <p className="text-sm leading-relaxed text-stone">
            Our fleet is deliberately small. Every vehicle is one we would drive
            ourselves on a weekend to the Coromandel. Every vehicle gets its
            service before its WOF is due, not after.
          </p>
        </div>

        <aside className="space-y-4 rounded-2xl border border-fog bg-white p-6 shadow-2xs md:col-span-4">
          <p className="eyebrow text-bush">AT A GLANCE</p>
          <dl className="space-y-3 text-sm">
            <div className="rounded-xl border border-fog/80 bg-bone/50 p-3.5">
              <dt className="text-xs text-stone">Branches</dt>
              <dd className="mt-0.5 font-semibold text-ink">
                Auckland &amp; Hamilton
              </dd>
            </div>
            <div className="rounded-xl border border-fog/80 bg-bone/50 p-3.5">
              <dt className="text-xs text-stone">Pricing</dt>
              <dd className="mt-0.5 font-semibold text-ink">
                NZD, GST inclusive
              </dd>
            </div>
            <div className="rounded-xl border border-fog/80 bg-bone/50 p-3.5">
              <dt className="text-xs text-stone">Inter-branch transfer</dt>
              <dd className="price-mono mt-0.5 font-semibold text-rust">
                $75.00 flat
              </dd>
            </div>
          </dl>
          <div className="pt-2">
            <Link
              href="/fleet"
              className="block w-full rounded-xl bg-rust px-4 py-2.5 text-center text-sm font-semibold text-white transition-colors hover:bg-rust-dark"
            >
              Explore the fleet
            </Link>
          </div>
        </aside>
      </div>
    </article>
  );
}
