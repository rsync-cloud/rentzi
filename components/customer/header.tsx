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
    <header className="sticky top-0 z-40 border-b border-white/10 bg-[#0F1217]/95 text-[#F3F6FA] backdrop-blur-md">
      <div className="mx-auto flex h-[68px] max-w-[1520px] items-center justify-between gap-3 px-4 sm:px-6 lg:px-12">
        {/* Brand Mark */}
        <Link
          href="/"
          className="group flex shrink-0 items-center gap-2.5"
          aria-label="Rentzi home"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#46D60C]/15 ring-1 ring-[#46D60C]/45 transition-transform duration-200 group-hover:scale-105">
            <FernMark className="h-5 w-5 text-[#46D60C]" />
          </span>
          <span className="font-display text-xl font-bold tracking-tight text-white">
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
              className="hidden h-9 items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.06] px-3.5 text-xs font-semibold text-slate-200 transition-colors hover:border-[#46D60C]/50 hover:text-[#46D60C] xl:inline-flex"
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
              className="hidden h-9 items-center rounded-full border border-[#46D60C]/50 bg-[#46D60C]/10 px-4 text-xs font-bold text-[#46D60C] transition-colors duration-200 hover:bg-[#46D60C] hover:text-[#0F1217] md:inline-flex"
            >
              Admin portal
            </Link>
          ) : user ? (
            <Link
              href="/account"
              className="hidden h-9 items-center rounded-full border border-white/20 bg-white/[0.06] px-4 text-xs font-bold text-white transition-colors duration-200 hover:border-[#46D60C] hover:text-[#46D60C] md:inline-flex"
            >
              My account
            </Link>
          ) : (
            <Link
              href="/login"
              className="hidden h-9 items-center rounded-full px-3.5 text-xs font-bold text-slate-200 transition-colors hover:bg-white/10 hover:text-[#46D60C] md:inline-flex"
            >
              Sign in
            </Link>
          )}

          <Link
            href="/booking/new"
            className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#46D60C] px-4 text-xs font-bold text-[#0F1217] shadow-xs transition-all duration-200 hover:bg-[#5ae820]"
          >
            <span>Book now</span>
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
