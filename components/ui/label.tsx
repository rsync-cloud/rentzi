import * as React from "react";
import { cn } from "@/lib/utils";

export interface LabelProps extends React.LabelHTMLAttributes<HTMLLabelElement> {
  required?: boolean;
}

export const Label = React.forwardRef<HTMLLabelElement, LabelProps>(
  ({ className, required, children, ...props }, ref) => (
    <label
      ref={ref}
      className={cn("mb-1 block text-xs font-medium text-stone", className)}
      {...props}
    >
      {children}
      {required && <span className="ml-0.5 text-rust" aria-hidden="true">*</span>}
    </label>
  ),
);
Label.displayName = "Label";
