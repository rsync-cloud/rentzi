import { DEFAULT_PHONE } from "@/lib/location-links";
import Link from "next/link";
import { FernMark } from "@/components/brand/fern-mark";
import { getCurrentUser } from "@/lib/auth/customer";
import { prisma } from "@/lib/prisma";
import { getBusinessInfoCached } from "@/lib/settings";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { MobileNav } from "@/components/customer/mobile-nav";
import { HeaderNav, HeaderScrollProgress, type NavItem } from "@/components/customer/header-nav";

const nav: NavItem[] = [
  { href: "/", label: "Home" },
  { href: "/fleet", label: "Fleet" },
  { href: "/quote", label: "Quote" },
  {
    href: "/locations",
    label: "Locations",
    children: [
      { href: "/locations/auckland", label: "Auckland Branch" },
      { href: "/locations/hamilton", label: "Hamilton Branch" },
    ],
  },
  { href: "/blog", label: "Blog" },
  { href: "/contact", label: "Contact Us" },
];

const mobileNavItems = [
  { href: "/", label: "Home" },
  { href: "/fleet", label: "Fleet" },
  { href: "/quote", label: "Quote" },
  { href: "/locations", label: "Locations" },
  { href: "/locations/auckland", label: "Auckland Branch" },
  { href: "/locations/hamilton", label: "Hamilton Branch" },
  { href: "/blog", label: "Blog" },
  { href: "/contact", label: "Contact Us" },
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
    <header className="neu-chrome-bar sticky top-0 z-40">
      <div className="mx-auto flex h-[72px] max-w-[1520px] items-center justify-between gap-3 px-4 sm:px-6 lg:px-12">
        {/* Brand Mark */}
        <Link
          href="/"
          className="group flex shrink-0 items-center gap-2.5"
          aria-label="Rentzi home"
        >
          <span className="neu-chrome-pill flex h-10 w-10 items-center justify-center rounded-2xl transition-transform duration-200 group-hover:scale-105">
            <FernMark className="h-5 w-5 text-[#0B3048] dark:text-[#B9F12F]" />
          </span>
          <span className="font-display text-xl font-bold tracking-tight text-[#0B3048] dark:text-[#F2F0EA]">
            Rentzi
          </span>
        </Link>

        {/* Center Pill Navigation */}
        <HeaderNav items={nav} />

        {/* Right Utility & Booking Actions */}
        <div className="flex shrink-0 items-center gap-2.5">
          {displayPhone && telHref && (
            <a
              href={telHref}
              className="neu-chrome-pill hidden h-9 items-center gap-1.5 rounded-full px-3.5 text-xs font-bold hover:text-[#008B8B] dark:hover:text-[#B9F12F] xl:inline-flex"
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
              className="neu-chrome-pill hidden h-9 items-center rounded-full px-4 text-xs font-bold text-[#0B3048] hover:bg-[#0B3048] hover:text-[#B9F12F] dark:text-[#B9F12F] md:inline-flex"
            >
              Admin portal
            </Link>
          ) : user ? (
            <Link
              href="/account"
              className="neu-chrome-pill hidden h-9 items-center rounded-full px-4 text-xs font-bold md:inline-flex"
            >
              My account
            </Link>
          ) : (
            <Link
              href="/login"
              className="neu-chrome-pill hidden h-9 items-center rounded-full px-4 text-xs font-bold hover:text-[#008B8B] dark:hover:text-[#B9F12F] md:inline-flex"
            >
              Sign in
            </Link>
          )}

          <Link
            href="/booking/new" prefetch={false}
            className="neu-chrome-cta inline-flex h-9 items-center gap-1.5 rounded-full px-4 text-xs font-extrabold"
          >
            <span>Book Now</span>
            <span aria-hidden="true">&rarr;</span>
          </Link>

          <MobileNav
            navItems={mobileNavItems}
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
