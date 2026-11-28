import Link from "next/link";
import { FernMark } from "@/components/brand/fern-mark";
import { getCurrentUser } from "@/lib/auth/customer";
import { prisma } from "@/lib/prisma";
import { getBusinessInfoCached } from "@/lib/settings";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { MobileNav } from "@/components/customer/mobile-nav";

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

  const displayPhone = business.phone || null;
  const telHref = business.phone
    ? `tel:${business.phone.replace(/\s/g, "")}`
    : null;

  return (
    <header className="sticky top-0 z-40 border-b border-fog bg-bone/85 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-[1200px] items-center justify-between px-4 md:px-6">
        <Link href="/" className="flex items-center gap-2" aria-label="FernDrive home">
          <FernMark className="h-7 w-7 text-bush" />
          <span className="font-display text-xl font-semibold tracking-tight text-ink">
            FernDrive
          </span>
        </Link>

        <nav className="hidden items-center gap-6 md:flex" aria-label="Primary">
          {nav.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="text-sm font-medium text-stone transition-colors duration-200 hover:text-ink"
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-3">
          {displayPhone && telHref && (
            <a
              href={telHref}
              className="hidden text-sm font-medium text-stone hover:text-ink md:block"
            >
              {displayPhone}
            </a>
          )}
          <div className="hidden md:block">
            <ThemeToggle />
          </div>
          {isStaff ? (
            <Link
              href="/admin"
              className="hidden rounded-sm border border-bush px-4 py-2 text-sm font-medium text-bush transition-colors duration-200 hover:bg-bush hover:text-bone md:inline-block"
            >
              Admin portal
            </Link>
          ) : user ? (
            <Link
              href="/account"
              className="hidden rounded-sm border border-ink px-4 py-2 text-sm font-medium text-ink transition-colors duration-200 hover:bg-ink hover:text-bone md:inline-block"
            >
              My account
            </Link>
          ) : (
            <Link
              href="/login"
              className="hidden text-sm font-medium text-stone hover:text-ink md:block"
            >
              Sign in
            </Link>
          )}
          <Link
            href="/search"
            className="rounded-sm bg-rust px-4 py-2 text-sm font-medium text-white transition-colors duration-200 hover:bg-rust-dark"
          >
            Book now
          </Link>
          <MobileNav
            navItems={nav}
            isSignedIn={!!user}
            phone={displayPhone}
            telHref={telHref}
          />
        </div>
      </div>
    </header>
  );
}
