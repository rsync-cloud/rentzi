import Link from "next/link";
import { Underline } from "@/components/brand/underline";
import { SearchWidget } from "@/components/customer/search-widget";

export default function HomePage() {
  return (
    <>
      <section className="paper-grain border-b border-fog">
        <div className="mx-auto grid max-w-[1200px] gap-10 px-4 py-16 md:grid-cols-12 md:px-6 md:py-24">
          <div className="md:col-span-7 md:col-start-2">
            <p className="eyebrow">NEW ZEALAND CAR RENTAL</p>
            <h1 className="mt-4 max-w-2xl">
              The road is yours.{" "}
              <span className="relative inline-block">
                We handle the car.
                <Underline className="absolute -bottom-2 left-0 h-3 w-full text-rust" />
              </span>
            </h1>
            <p className="mt-6 max-w-xl text-lg text-stone">
              Auckland and Hamilton. A fixed fleet you can book online, and a
              sourcing desk for everything else.
            </p>
          </div>
        </div>
      </section>

      <section className="border-b border-fog bg-bone">
        <div className="mx-auto max-w-[1200px] px-4 py-8 md:px-6">
          <SearchWidget />
        </div>
      </section>

      <section className="mx-auto max-w-[1200px] px-4 py-24 md:px-6">
        <p className="eyebrow">FEATURED FLEET</p>
        <h2 className="mt-3 max-w-xl">Cars chosen for New Zealand roads.</h2>
        <p className="mt-4 max-w-xl text-stone">
          Phase 2 adds the seeded fleet, filters, and vehicle detail pages.
        </p>
      </section>

      <section className="border-t border-fog bg-bush text-bone">
        <div className="mx-auto max-w-[1200px] px-4 py-24 md:px-6">
          <p className="eyebrow text-bone/60">CAN&rsquo;T SEE WHAT YOU NEED?</p>
          <h2 className="mt-3 max-w-2xl text-bone">
            People movers, utes, EVs, long-term — we source on request.
          </h2>
          <p className="mt-4 max-w-xl text-bone/70">
            Leave your number and we&rsquo;ll call you back within one business hour.
          </p>
          <Link
            href="/inquire"
            className="mt-8 inline-block rounded-sm border border-bone px-5 py-2.5 text-sm font-medium text-bone transition-colors hover:bg-bone hover:text-bush"
          >
            Make an inquiry
          </Link>
        </div>
      </section>
    </>
  );
}
