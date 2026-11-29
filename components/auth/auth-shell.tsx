import Link from "next/link";
import { FernMark } from "@/components/brand/fern-mark";

export function AuthShell({
  eyebrow,
  title,
  subtitle,
  children,
  footer,
}: {
  eyebrow: string;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  return (
    <div className="mx-auto flex min-h-[calc(100vh-4rem)] max-w-md flex-col justify-center px-4 py-12">
      <div className="mb-6 flex items-center gap-2.5">
        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-bush text-bone">
          <FernMark className="h-5 w-5" />
        </span>
        <Link href="/" className="font-display text-xl font-semibold text-ink">
          FernDrive
        </Link>
      </div>
      <div className="rounded-2xl border border-fog bg-white p-6 shadow-sm md:p-8">
        <p className="eyebrow">{eyebrow}</p>
        <h1 className="mt-2 font-display text-2xl font-semibold text-ink">
          {title}
        </h1>
        {subtitle && (
          <p className="mt-2 text-sm leading-relaxed text-stone">{subtitle}</p>
        )}
        <div className="mt-6">{children}</div>
      </div>
      {footer && (
        <div className="mt-5 text-center text-sm text-stone">{footer}</div>
      )}
    </div>
  );
}
