import { Underline } from "@/components/brand/underline";

export const metadata = { title: "About" };

export default function AboutPage() {
  return (
    <article className="mx-auto max-w-[1200px] px-4 py-12 md:px-6 md:py-16">
      <p className="eyebrow">ABOUT</p>
      <h1 className="relative mt-3 max-w-2xl text-ink">
        A small fleet with a{" "}
        <span className="relative inline-block">
          <em className="font-display italic">long</em>
          <Underline className="absolute -bottom-2 left-0 h-3 w-full text-rust" />
        </span>{" "}
        view.
      </h1>
      <div className="mt-10 grid gap-10 md:grid-cols-12">
        <div className="md:col-span-7 md:col-start-2">
          <p className="text-lg text-stone">
            FernDrive is a New Zealand-owned car rental business, based in Auckland
            and Hamilton. We run a fixed fleet you can book online, and a sourcing
            desk for everything else — people movers, utes, EVs, long-term leases.
          </p>
          <p className="mt-6 text-sm leading-relaxed text-stone">
            We started FernDrive because renting a car in New Zealand was more
            complicated than it needed to be. Hidden fees, opaque insurance tiers,
            an extra charge for the second driver. We stripped it back: what you
            see on the booking page is what you pay. GST is included. One-way
            between our two locations is a flat $75, not a surprise.
          </p>
          <p className="mt-6 text-sm leading-relaxed text-stone">
            Our fleet is deliberately small. Every vehicle is one we would drive
            ourselves on a weekend to the Coromandel. Every vehicle gets its
            service before its WOF is due, not after.
          </p>
        </div>
      </div>
    </article>
  );
}
