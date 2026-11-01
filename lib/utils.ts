import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

// Replace typographic dashes with ASCII hyphen.
// Covers: hyphen (U+2010), non-breaking hyphen (U+2011), figure dash (U+2012),
// en dash (U+2013), em dash (U+2014), horizontal bar (U+2015).
export function asciiHyphen(s: string): string {
  return s.replace(/[\u2010\u2011\u2012\u2013\u2014\u2015]/g, "-");
}
