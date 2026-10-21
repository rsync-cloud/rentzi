import * as React from "react";
import { cn } from "@/lib/utils";

export const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(
  ({ className, ...props }, ref) => (
    <input
      ref={ref}
      className={cn(
        "w-full rounded-sm border border-fog bg-bone px-3 py-2 text-sm text-ink placeholder:text-stone/70 focus:border-rust focus:outline-none focus:ring-2 focus:ring-rust/30",
        className,
      )}
      {...props}
    />
  ),
);
Input.displayName = "Input";
