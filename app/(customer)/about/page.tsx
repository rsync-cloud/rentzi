export const dynamic = "force-dynamic";
import Link from "next/link";
import { Underline } from "@/components/brand/underline";

export const metadata = { title: "About" };

export default function AboutPage() {
  return (
    <article className="mx-auto max-w-[1520px] px-4 py-12 sm:px-6 lg:px-12 md:py-16">
      <header>
        <p className="eyebrow">ABOUT</p>
        <h1 className="relative mt-2 text-ink">
          Born in New Zealand for the{" "}
          <span className="relative inline-block">
            <em className="font-display italic">Great Kiwi Road Trip.</em>
            <Underline className="absolute -bottom-2 left-0 h-3 w-full text-rust" />
          </span>
        </h1>
      </header>

      <div className="mt-10 w-full space-y-8 rounded-2xl border border-fog bg-white p-6 shadow-2xs sm:p-10">
        <div className="space-y-4">
          <p className="text-base font-medium leading-relaxed text-ink sm:text-lg">
            Rentzi started with a simple goal: remove the fine-print fees,
            confusing extras and counter drama from car hire.
          </p>
          <p className="text-sm leading-relaxed text-stone sm:text-base">
            We&apos;ve all been there. You land after a long flight, join a slow
            queue at the rental desk, and leave with a price that&apos;s somehow
            much higher than the one you booked. We thought travellers deserved
            better, so we built a car hire company that&apos;s local, honest and
            easy.
          </p>
        </div>

        <div className="space-y-2.5 border-t border-fog pt-6">
          <h2 className="font-display text-xl font-semibold text-ink sm:text-2xl">
            Local and Proud
          </h2>
          <p className="text-sm leading-relaxed text-stone sm:text-base">
            We&apos;re a New Zealand&ndash;owned and operated team based in
            Auckland and Hamilton. These are our home roads, and we love helping
            people explore them. Whether you&apos;re visiting from overseas,
            heading home for the holidays or planning a weekend escape,
            you&apos;ll be dealing with real locals who are here to help, not a
            faceless call centre.
          </p>
        </div>

        <div className="space-y-2.5 border-t border-fog pt-6">
          <h2 className="font-display text-xl font-semibold text-ink sm:text-2xl">
            Simple, Honest Pricing
          </h2>
          <p className="text-sm leading-relaxed text-stone sm:text-base">
            The price you see is the price you pay. Our rates are all-inclusive,
            in NZD with GST already included, and come with unlimited
            kilometres, so you can take the scenic route without watching the
            odometer.
          </p>
          <p className="text-sm leading-relaxed text-stone sm:text-base">
            Our discounts apply automatically, with no promo codes to hunt down.
            Book early, hire for longer or travel midweek, and the savings are
            added for you.
          </p>
        </div>

        <div className="space-y-2.5 border-t border-fog pt-6">
          <h2 className="font-display text-xl font-semibold text-ink sm:text-2xl">
            Keys in Minutes, Not Hours
          </h2>
          <p className="text-sm leading-relaxed text-stone sm:text-base">
            We&apos;ve done away with the paperwork marathon. Book online in a
            few clicks, then pick up your car in minutes and get on the road.
            Need to finish your trip somewhere else? Pick up in one city and
            return in another, with any one-way fee shown upfront before you
            book.
          </p>
        </div>

        <div className="space-y-2.5 border-t border-fog pt-6">
          <h2 className="font-display text-xl font-semibold text-ink sm:text-2xl">
            A Car for Every Adventure
          </h2>
          <p className="text-sm leading-relaxed text-stone sm:text-base">
            From fuel-efficient runabouts for city trips to roomy family cars
            and premium rides for something special, our fleet has a car for
            every kind of adventure. Every vehicle is safety-inspected and ready
            to go, and you can choose the level of insurance cover that suits
            your trip, from Limited to Full Cover.
          </p>
        </div>

        <div className="space-y-2.5 border-t border-fog pt-6">
          <h2 className="font-display text-xl font-semibold text-ink sm:text-2xl">
            Here for the Whole Trip
          </h2>
          <p className="text-sm leading-relaxed text-stone sm:text-base">
            Our support doesn&apos;t stop when you drive away. If you need
            anything along the way, our local team is just a call away, ready to
            help with real answers from people who know the roads.
          </p>
        </div>

        <div className="space-y-2.5 border-t border-fog pt-6">
          <h2 className="font-display text-xl font-semibold text-ink sm:text-2xl">
            More Than a Rental
          </h2>
          <p className="text-sm leading-relaxed text-stone sm:text-base">
            For us, it&apos;s not just about the car. It&apos;s about the beach
            days, the mountain passes, the detours worth taking and the memories
            you bring home. We&apos;re proud to be a small part of every
            journey.
          </p>
        </div>

        <div className="border-t border-fog pt-6">
          <p className="text-base font-semibold leading-relaxed text-ink sm:text-lg">
            No Surprises, No Stress. Just Easy, Honest Car Hire, so you can
            Focus on the Great Kiwi Road Trip.
          </p>

          <div className="mt-6">
            <Link
              href="/fleet"
              className="inline-flex h-11 items-center gap-2 rounded-full bg-rust px-6 text-sm font-semibold text-white transition-colors hover:bg-rust-dark"
            >
              <span>Explore The Fleet</span>
              <span aria-hidden="true">&rarr;</span>
            </Link>
          </div>
        </div>
      </div>
    </article>
  );
}
