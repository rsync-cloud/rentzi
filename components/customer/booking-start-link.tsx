"use client";

import Link from "next/link";
import { useFunMode } from "@/lib/fun/fun-preference";
import { playBookingStart } from "@/lib/fun/sounds";

export function BookingStartLink({
  href,
  className,
  children,
  target,
  rel,
}: {
  href: string;
  className?: string;
  children: React.ReactNode;
  target?: string;
  rel?: string;
}) {
  const { enabled } = useFunMode();

  function onClick() {
    if (enabled) playBookingStart();
  }

  return (
    <Link
      href={href}
      onClick={onClick}
      className={className}
      target={target}
      rel={rel}
      prefetch={false}
    >
      {children}
    </Link>
  );
}
