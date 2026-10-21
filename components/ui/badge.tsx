import { cn } from "@/lib/utils";

type Variant = "default" | "success" | "warning" | "error" | "info";

const variants: Record<Variant, string> = {
  default: "border-fog text-stone",
  success: "border-success text-success",
  warning: "border-warning text-warning",
  error: "border-error text-error",
  info: "border-info text-info",
};

export function Badge({
  variant = "default",
  children,
  className,
}: {
  variant?: Variant;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-block rounded-sm border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider",
        variants[variant],
        className,
      )}
    >
      {children}
    </span>
  );
}
