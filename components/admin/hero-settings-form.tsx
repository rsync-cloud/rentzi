"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { saveHeroAndFeaturedCategoriesAction } from "@/app/(admin)/admin/(shell)/settings/actions";

type ActiveCategoryOption = {
  id: string;
  name: string;
  slug: string;
  vehicleType: string;
};

export function HeroSettingsForm({
  activeCategories,
  initialHeroSlugs,
  initialFeaturedSlugs,
}: {
  activeCategories: ActiveCategoryOption[];
  initialHeroSlugs: string[];
  initialFeaturedSlugs: string[];
}) {
  const router = useRouter();
  const [hero1, setHero1] = useState<string>(
    initialHeroSlugs[0] ?? activeCategories[0]?.slug ?? "",
  );
  const [hero2, setHero2] = useState<string>(
    initialHeroSlugs[1] ?? activeCategories[1]?.slug ?? "",
  );
  const [featuredSlugs, setFeaturedSlugs] = useState<string[]>(() => {
    if (initialFeaturedSlugs.length > 0) return initialFeaturedSlugs.slice(0, 5);
    return activeCategories.slice(0, 5).map((c) => c.slug);
  });
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState<{ type: "ok" | "err"; text: string } | null>(
    null,
  );

  function toggleFeatured(slug: string) {
    setMessage(null);
    setFeaturedSlugs((prev) => {
      if (prev.includes(slug)) {
        return prev.filter((s) => s !== slug);
      }
      if (prev.length >= 5) {
        return prev;
      }
      return [...prev, slug];
    });
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setMessage(null);
    const chosenHero = Array.from(new Set([hero1, hero2].filter(Boolean))).slice(0, 2);
    const chosenFeatured = Array.from(new Set(featuredSlugs.filter(Boolean))).slice(
      0,
      5,
    );

    startTransition(async () => {
      const res = await saveHeroAndFeaturedCategoriesAction({
        heroSlugs: chosenHero,
        featuredSlugs: chosenFeatured,
      });
      if (!res.ok) {
        setMessage({ type: "err", text: res.error });
        return;
      }
      setMessage({
        type: "ok",
        text: "Saved Heroshot (up to 2) and Featured Fleet (up to 5) categories.",
      });
      router.refresh();
    });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="space-y-4">
        <div>
          <h2 className="font-display text-lg font-semibold text-ink">
            Homepage Heroshot categories (up to 2)
          </h2>
          <p className="mt-1 text-xs text-stone">
            Select up to 2 active categories to rotate in the homepage hero slideshow.
          </p>
        </div>

        {activeCategories.length === 0 ? (
          <p className="rounded-xl border border-fog bg-bone/50 p-4 text-xs text-stone">
            No active categories available. Activate categories under Admin &rarr; Categories first.
          </p>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="hero-cat-1"
                className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-stone"
              >
                Slide 1 category
              </label>
              <select
                id="hero-cat-1"
                value={hero1}
                onChange={(e) => setHero1(e.target.value)}
                className="w-full rounded-xl border border-fog bg-bone/50 px-3.5 py-2.5 text-sm text-ink focus:border-rust focus:bg-white focus:outline-none"
              >
                <option value="">None</option>
                {activeCategories.map((c) => (
                  <option key={c.id} value={c.slug}>
                    {c.name} ({c.vehicleType})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="hero-cat-2"
                className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-stone"
              >
                Slide 2 category
              </label>
              <select
                id="hero-cat-2"
                value={hero2}
                onChange={(e) => setHero2(e.target.value)}
                className="w-full rounded-xl border border-fog bg-bone/50 px-3.5 py-2.5 text-sm text-ink focus:border-rust focus:bg-white focus:outline-none"
              >
                <option value="">None</option>
                {activeCategories.map((c) => (
                  <option key={c.id} value={c.slug}>
                    {c.name} ({c.vehicleType})
                  </option>
                ))}
              </select>
            </div>
          </div>
        )}
      </div>

      <div className="space-y-3 border-t border-fog pt-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-display text-base font-semibold text-ink">
              Featured Fleet — Popular vehicles (up to 5 categories)
            </h3>
            <p className="mt-0.5 text-xs text-stone">
              Selected categories appear as the first 5 cards on the homepage; the 6th card links to Explore full fleet.
            </p>
          </div>
          <span className="rounded-full bg-bone px-3 py-1 text-xs font-semibold text-ink price-mono">
            {featuredSlugs.length}/5 selected
          </span>
        </div>

        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {activeCategories.map((c) => {
            const checked = featuredSlugs.includes(c.slug);
            const disabled = !checked && featuredSlugs.length >= 5;
            return (
              <label
                key={c.id}
                className={`flex cursor-pointer items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-xs transition-colors ${
                  checked
                    ? "border-rust bg-rust/5 font-semibold text-ink"
                    : disabled
                      ? "cursor-not-allowed border-fog bg-bone/40 text-stone opacity-60"
                      : "border-fog bg-white text-ink hover:border-stone"
                }`}
              >
                <span className="truncate">
                  {c.name}{" "}
                  <span className="text-[11px] font-normal text-stone">· {c.vehicleType}</span>
                </span>
                <input
                  type="checkbox"
                  checked={checked}
                  disabled={disabled}
                  onChange={() => toggleFeatured(c.slug)}
                  className="accent-rust"
                />
              </label>
            );
          })}
        </div>
      </div>

      {message && (
        <p
          role="status"
          className={`rounded-xl px-4 py-2.5 text-xs font-medium ${
            message.type === "ok"
              ? "border border-emerald-300 bg-emerald-50 text-emerald-900"
              : "border border-rose-300 bg-rose-50 text-rose-900"
          }`}
        >
          {message.text}
        </p>
      )}

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={pending}
          className="rounded-full bg-rust px-5 py-2 text-xs font-semibold text-white shadow-2xs transition-colors hover:bg-rust-dark disabled:opacity-50"
        >
          {pending ? "Saving…" : "Save Heroshot & Featured settings"}
        </button>
      </div>
    </form>
  );
}
