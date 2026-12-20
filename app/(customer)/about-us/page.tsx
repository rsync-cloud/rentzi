import type { Metadata } from "next";
import Link from "next/link";
import type { ComponentType, SVGProps } from "react";

export const metadata: Metadata = {
  title: "About Us | Rentzi",
  description:
    "Born in New Zealand for the Great Kiwi Road Trip. Local, honest, all-inclusive car hire in Auckland and Hamilton.",
};

type IconComponent = ComponentType<SVGProps<SVGSVGElement>>;

function SparklesIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" {...props}>
      <path d="M12 3l1.9 4.6L18.5 9.5l-4.6 1.9L12 16l-1.9-4.6L5.5 9.5l4.6-1.9L12 3z" />
      <path d="M19 15l.9 2.1L22 18l-2.1.9L19 21l-.9-2.1L16 18l2.1-.9L19 15z" />
    </svg>
  );
}

function MapPinIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" {...props}>
      <path d="M12 21s-6-5.35-6-11a6 6 0 1 1 12 0c0 5.65-6 11-6 11z" />
      <circle cx="12" cy="10" r="2.5" />
    </svg>
  );
}

function TagIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" {...props}>
      <path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z" />
      <circle cx="7" cy="7" r="1.5" />
    </svg>
  );
}

function KeyRoundIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" {...props}>
      <circle cx="7.5" cy="15.5" r="4.5" />
      <path d="M11.3 11.7L21 2" />
      <path d="M18 5l3 3" />
      <path d="M15.5 7.5l3 3" />
    </svg>
  );
}

function CarFrontIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" {...props}>
      <path d="M5 11l1.5-4.5A2 2 0 0 1 8.4 5h7.2a2 2 0 0 1 1.9 1.5L19 11" />
      <path d="M3 17v-4a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v4" />
      <path d="M5 17v2a1 1 0 0 0 1 1h1a1 1 0 0 0 1-1v-2" />
      <path d="M16 17v2a1 1 0 0 0 1 1h1a1 1 0 0 0 1-1v-2" />
      <circle cx="7.5" cy="14" r="1" />
      <circle cx="16.5" cy="14" r="1" />
    </svg>
  );
}

function HeadphonesIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" {...props}>
      <path d="M4 14v-2a8 8 0 0 1 16 0v2" />
      <rect x="3" y="13" width="4" height="7" rx="1.5" />
      <rect x="17" y="13" width="4" height="7" rx="1.5" />
    </svg>
  );
}

function CompassIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" {...props}>
      <circle cx="12" cy="12" r="9" />
      <polygon points="16.2 7.8 13.8 13.8 7.8 16.2 10.2 10.2 16.2 7.8" />
    </svg>
  );
}

function XCircleIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" {...props}>
      <circle cx="12" cy="12" r="9" />
      <path d="M15 9l-6 6" />
      <path d="M9 9l6 6" />
    </svg>
  );
}

function CheckCircleIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" {...props}>
      <circle cx="12" cy="12" r="9" />
      <path d="M8.5 12.5l2.5 2.5 4.5-5" />
    </svg>
  );
}

const HIGHLIGHTS: Array<{
  text: string;
  negative: boolean;
}> = [
  { text: "Long queues at the rental desk", negative: true },
  { text: "Surprise fees at the counter", negative: true },
  { text: "Keys in minutes, not hours", negative: false },
  { text: "The price you see is the price you pay", negative: false },
  { text: "Real local support, just a call away", negative: false },
];

const ABOUT_SECTIONS: Array<{
  title: string;
  icon: IconComponent;
  paragraphs: string[];
}> = [
  {
    title: "Local and Proud",
    icon: MapPinIcon,
    paragraphs: [
      "We're a New Zealand–owned and operated team based in Auckland and Hamilton. These are our home roads, and we love helping people explore them. Whether you're visiting from overseas, heading home for the holidays or planning a weekend escape, you'll be dealing with real locals who are here to help, not a faceless call centre.",
    ],
  },
  {
    title: "Simple, Honest Pricing",
    icon: TagIcon,
    paragraphs: [
      "The price you see is the price you pay. Our rates are all-inclusive, in NZD with GST already included, and come with unlimited kilometres, so you can take the scenic route without watching the odometer.",
      "Our discounts apply automatically, with no promo codes to hunt down. Book early, hire for longer or travel midweek, and the savings are added for you.",
    ],
  },
  {
    title: "Keys in Minutes, Not Hours",
    icon: KeyRoundIcon,
    paragraphs: [
      "We've done away with the paperwork marathon. Book online in a few clicks, then pick up your car in minutes and get on the road. Need to finish your trip somewhere else? Pick up in one city and return in another, with any one-way fee shown upfront before you book.",
    ],
  },
  {
    title: "A Car for Every Adventure",
    icon: CarFrontIcon,
    paragraphs: [
      "From fuel-efficient runabouts for city trips to roomy family cars and premium rides for something special, our fleet has a car for every kind of adventure. Every vehicle is safety-inspected and ready to go, and you can choose the level of insurance cover that suits your trip, from Limited to Full Cover.",
    ],
  },
  {
    title: "Here for the Whole Trip",
    icon: HeadphonesIcon,
    paragraphs: [
      "Our support doesn't stop when you drive away. If you need anything along the way, our local team is just a call away, ready to help with real answers from people who know the roads.",
    ],
  },
  {
    title: "More Than a Rental",
    icon: CompassIcon,
    paragraphs: [
      "For us, it's not just about the car. It's about the beach days, the mountain passes, the detours worth taking and the memories you bring home. We're proud to be a small part of every journey.",
    ],
  },
];

export default function AboutUsPage() {
  return (
    <div className="bg-[#ECEEF3] dark:bg-[#091E2D]">
      {/* Top Hero Banner */}
      <section className="mx-auto w-full max-w-[1520px] px-4 pt-8 pb-6 sm:px-6 lg:px-12 md:pt-12">
        <div className="relative overflow-hidden rounded-[34px] bg-[#0B3048] px-7 py-14 text-white shadow-xl md:px-14 md:py-20">
          <img
            src="/For-about-rentzi-landscape-wide.png"
            alt=""
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#0B3048]/92 via-[#0B3048]/78 to-[#0B3048]/52"
          />
          <div className="relative z-10 max-w-3xl">
            <p className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-[#B9F12F]">
              ABOUT RENTZI
            </p>
            <h1 className="mt-3 text-3xl font-extrabold leading-tight tracking-tight text-white sm:text-4xl md:text-[44px]">
              Born in New Zealand for the{" "}
              <span className="inline-block rounded-2xl bg-[#B9F12F] px-3 py-0.5 text-[#0B3048]">
                Great Kiwi Road Trip.
              </span>
            </h1>
            <p className="mt-5 max-w-2xl text-base font-medium leading-relaxed text-slate-200 md:text-lg">
              Rentzi started with a simple goal: remove the fine-print fees,
              confusing extras and counter drama from car hire.
            </p>
          </div>
        </div>
      </section>

      {/* Section 1 (Compact Highlights) + Why We Started side-by-side */}
      <section className="mx-auto w-full max-w-[1520px] px-4 pt-4 pb-2 sm:px-6 lg:px-12 md:pt-6">
        <div className="grid gap-6 md:grid-cols-2">
          <div className="rounded-2xl border border-[#0B3048]/10 bg-white p-7 dark:border-white/10 dark:bg-[#0D324B] md:p-8">
            <ul className="space-y-3.5">
              {HIGHLIGHTS.map((item) => (
                <li key={item.text} className="flex items-center gap-3">
                  {item.negative ? (
                    <XCircleIcon
                      className="h-5 w-5 shrink-0 text-red-500"
                      aria-hidden="true"
                    />
                  ) : (
                    <CheckCircleIcon
                      className="h-5 w-5 shrink-0 text-emerald-600 dark:text-[#B9F12F]"
                      aria-hidden="true"
                    />
                  )}
                  <span
                    className={
                      item.negative
                        ? "text-sm font-medium text-slate-400 line-through dark:text-slate-400 md:text-[15px]"
                        : "text-sm font-bold text-[#0B3048] dark:text-[#F2F0EA] md:text-[15px]"
                    }
                  >
                    {item.text}
                  </span>
                </li>
              ))}
            </ul>
          </div>

          <article className="flex flex-col justify-center rounded-2xl border border-[#0B3048]/10 bg-white p-7 text-[#0B3048] dark:border-white/10 dark:bg-[#0D324B] dark:text-[#F2F0EA] md:p-8">
            <div className="flex items-center gap-3.5">
              <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#0B3048] text-[#B9F12F] dark:bg-[#B9F12F] dark:text-[#0B3048]">
                <SparklesIcon className="h-5 w-5" aria-hidden="true" />
              </span>
              <h2 className="text-xl font-extrabold tracking-tight text-[#0B3048] dark:text-[#F2F0EA] sm:text-2xl">
                Why We Started
              </h2>
            </div>
            <div className="mt-4 space-y-3 text-sm leading-relaxed text-[#2A475C] dark:text-slate-200 md:text-base">
              <p>
                We&apos;ve all been there. You land after a long flight, join a
                slow queue at the rental desk, and leave with a price
                that&apos;s somehow much higher than the one you booked. We
                thought travellers deserved better, so we built a car hire
                company that&apos;s local, honest and easy.
              </p>
            </div>
          </article>
        </div>
      </section>

      {/* Remaining 6 Content Tiles in 2 Columns */}
      <section className="mx-auto w-full max-w-[1520px] px-4 py-8 sm:px-6 lg:px-12 md:py-10">
        <div className="grid gap-6 md:grid-cols-2">
          {ABOUT_SECTIONS.map((section) => {
            const Icon = section.icon;
            return (
              <article
                key={section.title}
                className="flex flex-col rounded-2xl border border-[#0B3048]/10 bg-white p-7 text-[#0B3048] dark:border-white/10 dark:bg-[#0D324B] dark:text-[#F2F0EA] md:p-8"
              >
                <div className="flex items-center gap-3.5">
                  <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#0B3048] text-[#B9F12F] dark:bg-[#B9F12F] dark:text-[#0B3048]">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <h2 className="text-xl font-extrabold tracking-tight text-[#0B3048] dark:text-[#F2F0EA] sm:text-2xl">
                    {section.title}
                  </h2>
                </div>
                <div className="mt-4 space-y-3 text-sm leading-relaxed text-[#2A475C] dark:text-slate-200 md:text-base">
                  {section.paragraphs.map((text, idx) => (
                    <p key={idx}>{text}</p>
                  ))}
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* Bottom Landscape CTA Section: blue text header (max 2 lines) + button on top of image */}
      <section className="mx-auto w-full max-w-[1520px] px-4 pt-4 pb-16 sm:px-6 lg:px-12 md:pb-20">
        <div className="overflow-hidden rounded-[34px] bg-[#0B3048] shadow-xl">
          <div className="flex flex-col items-center justify-center px-6 py-10 text-center md:px-12 md:py-12">
            <h2 className="max-w-5xl text-xl font-extrabold leading-snug tracking-tight text-white sm:text-2xl lg:text-[32px]">
              No Surprises, No Stress. Just Easy, Honest Car Hire, so you can
              Focus on the{" "}
              <span className="text-[#B9F12F]">Great Kiwi Road Trip.</span>
            </h2>
          </div>

          <div className="relative h-56 w-full sm:h-72 md:h-80">
            <img
              src="/For-about-rentzi-landscape-wide.png"
              alt="New Zealand scenic road"
              className="block h-full w-full object-cover object-center"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-[#0B3048]/25"
            />
            <div className="absolute inset-0 flex items-center justify-center">
              <Link
                href="/fleet"
                className="inline-flex h-12 shrink-0 items-center justify-center rounded-full bg-[#B9F12F] px-8 text-sm font-bold text-[#0B3048] shadow-lg transition-colors hover:bg-[#C7F64B]"
              >
                Explore The Fleet &rarr;
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
