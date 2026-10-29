import { z } from "zod";

// Top common passwords (subset - enough to catch the obvious ones).
// Full HIBP breach check belongs in Phase 9 (needs API).
const COMMON = new Set([
  "password", "password1", "password123", "passw0rd", "letmein",
  "qwerty", "qwerty123", "123456789012", "1234567890123", "123451234512",
  "welcome123", "admin123456", "iloveyou123", "monkey123456",
  "dragon123456", "football1234", "baseball1234", "sunshine1234",
  "princess1234", "trustno1", "starwars123", "whatever1234",
  "zaq12wsx", "1qaz2wsx3edc", "qazwsxedc123", "abc123456789",
  "123456789abc", "ferndrive", "ferndrive123",
]);

export function scoreStrength(pw: string): {
  score: 0 | 1 | 2 | 3 | 4;
  label: "Too short" | "Weak" | "Fair" | "Good" | "Strong";
} {
  if (pw.length < 12) return { score: 0, label: "Too short" };

  let s = 0;
  if (pw.length >= 12) s++;
  if (pw.length >= 16) s++;
  if (/[a-z]/.test(pw) && /[A-Z]/.test(pw)) s++;
  if (/\d/.test(pw)) s++;
  if (/[^A-Za-z0-9]/.test(pw)) s++;

  // Penalties
  if (/(.)\1{2,}/.test(pw)) s -= 1;                 // aaa
  if (/(0123|1234|2345|3456|4567|5678|6789)/.test(pw)) s -= 1;
  if (COMMON.has(pw.toLowerCase())) return { score: 0, label: "Too short" };

  const capped = Math.max(0, Math.min(4, s));
  const labels = ["Too short", "Weak", "Fair", "Good", "Strong"] as const;
  return { score: capped as 0 | 1 | 2 | 3 | 4, label: labels[capped] };
}

export const newPasswordSchema = z
  .string()
  .min(12, "Password must be at least 12 characters")
  .max(128, "Password too long (max 128 characters)")
  .refine((pw) => /[a-z]/.test(pw), {
    message: "Must contain a lowercase letter",
  })
  .refine((pw) => /[A-Z]/.test(pw), {
    message: "Must contain an uppercase letter",
  })
  .refine((pw) => /[0-9]/.test(pw), {
    message: "Must contain a number",
  })
  .refine((pw) => /[^A-Za-z0-9]/.test(pw), {
    message: "Must contain a special character (e.g. ! @ # $ %)",
  })
  .refine((pw) => !COMMON.has(pw.toLowerCase()), {
    message: "That password is too common. Please choose another.",
  });
