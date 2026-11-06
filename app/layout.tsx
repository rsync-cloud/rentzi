import type { Metadata } from "next";
import { fraunces, instrumentSans, jetbrainsMono } from "@/lib/fonts";
import "./globals.css";
import { ThemeProvider } from "@/components/theme/theme-provider";
import { SkipLink } from "@/components/ui/skip-link";

export const metadata: Metadata = {
  metadataBase: new URL("https://ferndrive.co.nz"),
  title: {
    default: "FernDrive - New Zealand car rental",
    template: "%s · FernDrive",
  },
  description:
    "New Zealand car rental in Auckland and Hamilton. Free cancellation, no hidden fees, NZ owned.",
  openGraph: {
    type: "website",
    locale: "en_NZ",
    siteName: "FernDrive",
  },
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      lang="en-NZ"
      suppressHydrationWarning
      className={`${fraunces.variable} ${instrumentSans.variable} ${jetbrainsMono.variable}`}
    >
      <body className="min-h-dvh bg-bone text-ink antialiased">
        <SkipLink />
        <ThemeProvider>{children}</ThemeProvider>
      </body>
    </html>
  );
}
