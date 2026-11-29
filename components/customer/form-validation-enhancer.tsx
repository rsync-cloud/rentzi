"use client";

import { useEffect } from "react";

export function FormValidationEnhancer() {
  useEffect(() => {
    function handleInvalid(event: Event) {
      const target = event.target as
        | HTMLInputElement
        | HTMLSelectElement
        | HTMLTextAreaElement
        | null;
      if (!target) return;

      event.preventDefault();
      target.classList.add("border-error", "ring-2", "ring-error/25");

      const clear = () => {
        target.classList.remove("border-error", "ring-2", "ring-error/25");
      };
      target.addEventListener("input", clear, { once: true });
      target.addEventListener("change", clear, { once: true });
    }

    document.addEventListener("invalid", handleInvalid, true);
    return () => document.removeEventListener("invalid", handleInvalid, true);
  }, []);

  return null;
}
