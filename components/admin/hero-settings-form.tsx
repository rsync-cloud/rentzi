"use client";

import { CustomDropdown, type DropdownOption } from "@/components/customer/custom-dropdown";

import { useMemo, useState, useTransition } from "react";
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
  const [baseline, setBaseline] = useState(() => ({
    hero1: initialHeroSlugs[0] ?? "",
    hero2: initialHeroSlugs[1] ?? "",
    featuredSlugs: [...initialFeaturedSlugs],
  }));
  const [heroConfirmOpen, setHeroConfirmOpen] = useState(false);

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

  const heroCategoryOptions: readonly DropdownOption[] = [
    { value: "", label: "— None —" },
    ...activeCategories.map((c) => ({
      value: c.slug,
      label: `${c.name} (${c.vehicleType})`,
    })),
  ];

  const heroChanges = useMemo(() => {
    const out: string[] = [];
    if (hero1 !== baseline.hero1) out.push(`Slide 1 category: ${baseline.hero1 || "None"} → ${hero1 || "None"}`);
    if (hero2 !== baseline.hero2) out.push(`Slide 2 category: ${baseline.hero2 || "None"} → ${hero2 || "None"}`);
    const beforeFeat = baseline.featuredSlugs.join(", ") || "None";
    const afterFeat = featuredSlugs.join(", ") || "None";
    if (beforeFeat !== afterFeat) out.push(`Featured fleet: ${beforeFeat} → ${afterFeat}`);
    return out;
  }, [hero1, hero2, featuredSlugs, baseline]);
  const isHeroDirty = heroChanges.length > 0;

  return (
    <form onSubmit={(e) => { e.preventDefault(); if (!isHeroDirty || pending) return; setHeroConfirmOpen(true); }} className="space-y-6">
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
          <p className="rounded-xl border border-[#0B3048]/15 bg-[#FAFBFD] p-4 text-xs text-stone">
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
              <CustomDropdown
                size="sm"
                value={hero1}
                onChange={(val) => setHero1(val)}
                options={heroCategoryOptions}
                ariaLabel="Slide 1 category"
              />
            </div>

            <div>
              <label
                htmlFor="hero-cat-2"
                className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-stone"
              >
                Slide 2 category
              </label>
              <CustomDropdown
                size="sm"
                value={hero2}
                onChange={(val) => setHero2(val)}
                options={heroCategoryOptions}
                ariaLabel="Slide 2 category"
              />
            </div>
          </div>
        )}
      </div>

      <div className="space-y-3 border-t border-[#0B3048]/15 pt-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-display text-base font-semibold text-ink">
              Featured Fleet — Popular vehicles (up to 5 categories)
            </h3>
            <p className="mt-0.5 text-xs text-stone">
              Selected categories appear as the first 5 cards on the homepage; the 6th card links to Explore full fleet.
            </p>
          </div>
          <span className="rounded-xl bg-[#FAFBFD] px-3 py-1 text-xs font-semibold text-ink price-mono">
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
                    ? "border-[#0B3048] bg-[#0B3048]/5 font-semibold text-ink"
                    : disabled
                      ? "cursor-not-allowed border-[#0B3048]/15 bg-[#FAFBFD] text-stone opacity-60"
                      : "border-[#0B3048]/15 bg-white text-ink hover:border-stone"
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
                  className="accent-[#0B3048]"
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
          disabled={!isHeroDirty || pending}
          className="rounded-xl bg-[#B9F12F] px-5 py-2 text-xs font-extrabold text-[#0B3048] shadow-[0_6px_18px_-4px_rgba(185,241,47,0.55)] hover:bg-[#C7F64B] transition-colors  disabled:opacity-50"
        >
          {pending ? "Saving…" : "Save Heroshot & Featured settings"}
        </button>
      </div>
      {heroConfirmOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B3048]/50 p-4 backdrop-blur-[2px]"
        >
          <div className="w-full max-w-md space-y-4 rounded-2xl border border-[#0B3048]/15 bg-white p-6 shadow-2xl">
            <h3 className="text-base font-extrabold text-[#0B3048]">
              Save Featured Settings ({heroChanges.length})?
            </h3>
            <ul className="space-y-1.5 rounded-xl border border-[#0B3048]/10 bg-[#FAFBFD] p-3.5 text-xs text-[#0B3048]">
              {heroChanges.map((c, idx) => (
                <li key={idx} className="font-medium">• {c}</li>
              ))}
            </ul>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setHeroConfirmOpen(false)}
                className="inline-flex h-9 items-center rounded-xl border border-[#0B3048]/15 bg-white px-4 text-xs font-bold text-[#0B3048] hover:bg-[#ECEEF3]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  setHeroConfirmOpen(false);
                  const formEl = document.querySelector("form");
                  if (formEl) {
                    setBaseline({ hero1, hero2, featuredSlugs: [...featuredSlugs] });
                    void handleSubmit({ preventDefault() {} } as React.FormEvent<HTMLFormElement>);
                  }
                }}
                className="inline-flex h-9 items-center rounded-xl bg-[#B9F12F] px-4 text-xs font-extrabold text-[#0B3048] hover:bg-[#C7F64B]"
              >
                Confirm &amp; Save
              </button>
            </div>
          </div>
        </div>
      )}
    </form>
  );
}
