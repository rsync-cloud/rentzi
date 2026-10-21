import * as React from "react";
import { cn } from "@/lib/utils";

export const Select = React.forwardRef<
  HTMLSelectElement,
  React.SelectHTMLAttributes<HTMLSelectElement>
>(({ className, ...props }, ref) => (
  <select
    ref={ref}
    className={cn(
      "w-full rounded-sm border border-fog bg-bone px-3 py-2 text-sm text-ink focus:border-rust focus:outline-none focus:ring-2 focus:ring-rust/30",
      className,
    )}
    {...props}
  />
));
Select.displayName = "Select";

export const Textarea = React.forwardRef<
  HTMLTextAreaElement,
  React.TextareaHTMLAttributes<HTMLTextAreaElement>
>(({ className, ...props }, ref) => (
  <textarea
    ref={ref}
    className={cn(
      "w-full rounded-sm border border-fog bg-bone px-3 py-2 text-sm text-ink focus:border-rust focus:outline-none focus:ring-2 focus:ring-rust/30",
      className,
    )}
    {...props}
  />
));
Textarea.displayName = "Textarea";

export function Checkbox({
  className,
  ...props
}: React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      type="checkbox"
      className={cn(
        "h-4 w-4 rounded-sm border border-fog text-rust focus:ring-2 focus:ring-rust/30",
        className,
      )}
      {...props}
    />
  );
}
