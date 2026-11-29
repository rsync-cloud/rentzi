import { DEFAULT_PHONE } from "@/lib/location-links";
import Link from "next/link";
import { FernMark } from "@/components/brand/fern-mark";
import { getCurrentUser } from "@/lib/auth/customer";
import { prisma } from "@/lib/prisma";
import { getBusinessInfoCached } from "@/lib/settings";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { MobileNav } from "@/components/customer/mobile-nav";
import { HeaderNav, HeaderScrollProgress } from "@/components/customer/header-nav";

const nav = [
  { href: "/", label: "Home" },
  { href: "/fleet", label: "Fleet" },
  { href: "/quote", label: "Get a quote" },
  { href: "/inquire", label: "Inquire" },
  { href: "/locations", label: "Locations" },
  { href: "/insurance", label: "Insurance" },
  { href: "/faq", label: "FAQ" },
];

export async function Header() {
  const [user, business] = await Promise.all([
    getCurrentUser(),
    getBusinessInfoCached(),
  ]);

  let isStaff = false;
  if (user) {
    const profile = await prisma.profile.findUnique({
      where: { id: user.id },
      select: { role: true },
    });
    const staffRoles = ["super_admin", "manager", "staff", "read_only"];
    isStaff = !!profile?.role && staffRoles.includes(profile.role);
  }

  const displayPhone = business.phone || DEFAULT_PHONE;
  const telHref = `tel:${displayPhone.replace(/\s+/g, "")}`;

  return (
    <header className="sticky top-0 z-40 border-b border-fog bg-bone/90 backdrop-blur-md">
      <div className="mx-auto flex h-[68px] max-w-[1200px] items-center justify-between gap-3 px-4 md:px-6">
        {/* Brand Mark */}
        <Link
          href="/"
          className="group flex shrink-0 items-center gap-2.5"
          aria-label="FernDrive home"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-bush/20 bg-white shadow-2xs transition-transform duration-200 group-hover:scale-105">
            <FernMark className="h-5 w-5 text-bush" />
          </span>
          <span className="font-display text-xl font-semibold tracking-tight text-ink">
            FernDrive
          </span>
        </Link>

        {/* Center Pill Navigation */}
        <HeaderNav items={nav} />

        {/* Right Utility & Booking Actions */}
        <div className="flex shrink-0 items-center gap-2.5">
          {displayPhone && telHref && (
            <a
              href={telHref}
              className="hidden items-center gap-1.5 rounded-full border border-fog bg-white/80 px-3 py-1.5 text-xs font-medium text-stone transition-colors hover:border-stone/60 hover:text-ink xl:inline-flex"
            >
              <span aria-hidden="true">📞</span>
              <span>{displayPhone}</span>
            </a>
          )}

          <div className="hidden md:block">
            <ThemeToggle />
          </div>

          {isStaff ? (
            <Link
              href="/admin"
              className="hidden rounded-lg border border-bush bg-white px-3.5 py-2 text-xs font-semibold text-bush transition-colors duration-200 hover:bg-bush hover:text-bone md:inline-block lg:text-sm"
            >
              Admin portal
            </Link>
          ) : user ? (
            <Link
              href="/account"
              className="hidden rounded-lg border border-ink bg-white px-3.5 py-2 text-xs font-semibold text-ink transition-colors duration-200 hover:bg-ink hover:text-bone md:inline-block lg:text-sm"
            >
              My account
            </Link>
          ) : (
            <Link
              href="/login"
              className="hidden rounded-lg px-3 py-2 text-xs font-semibold text-stone transition-colors hover:text-ink md:inline-block lg:text-sm"
            >
              Sign in
            </Link>
          )}

          <Link
            href="/search"
            className="inline-flex items-center gap-1.5 rounded-lg bg-rust px-4 py-2 text-xs font-semibold text-white shadow-xs transition-all duration-200 hover:bg-rust-dark lg:text-sm"
          >
            <span>Book now</span>
            <span aria-hidden="true">&rarr;</span>
          </Link>

          <MobileNav
            navItems={nav}
            isSignedIn={!!user}
            isStaff={isStaff}
            phone={displayPhone}
            telHref={telHref}
          />
        </div>
      </div>
      <HeaderScrollProgress />
    </header>
  );
}
