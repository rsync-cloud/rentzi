"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  createCategoryTagAction,
  deleteCategoryTagAction,
  updateCategoryTagAction,
} from "@/app/(admin)/admin/(shell)/categories/actions";
import {
  TAG_COLOR_PRESETS,
  pickContrastingTextColor,
  type CategoryTagDTO,
} from "@/lib/category-tags";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";

export function CategoryTagsCollapsible({ tags }: { tags: CategoryTagDTO[] }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [label, setLabel] = useState("");
  const [bgColor, setBgColor] = useState<string>("#0B3048");
  const [textColor, setTextColor] = useState<string>("#FFFFFF");
  const [autoContrast, setAutoContrast] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [pendingTagId, setPendingTagId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<CategoryTagDTO | null>(null);
  const [isPending, startTransition] = useTransition();

  const { enabledTags, disabledTags } = useMemo(() => {
    const enabled: CategoryTagDTO[] = [];
    const disabled: CategoryTagDTO[] = [];
    for (const t of tags) {
      if (t.active) enabled.push(t);
      else disabled.push(t);
    }
    return { enabledTags: enabled, disabledTags: disabled };
  }, [tags]);

  const handleBgChange = (nextBg: string) => {
    setBgColor(nextBg);
    if (autoContrast) {
      setTextColor(pickContrastingTextColor(nextBg));
    }
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    const trimmed = label.trim();
    if (!trimmed) {
      setError("Please enter a tag label.");
      return;
    }
    startTransition(async () => {
      const res = await createCategoryTagAction({ label: trimmed, bgColor, textColor });
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setLabel("");
      setNotice(`Created tag "${trimmed.toUpperCase()}".`);
      router.refresh();
    });
  };

  const handleToggleActive = (tag: CategoryTagDTO) => {
    setError(null);
    setNotice(null);
    setPendingTagId(tag.id);
    const nextActive = !tag.active;
    startTransition(async () => {
      const res = await updateCategoryTagAction(tag.id, { active: nextActive });
      setPendingTagId(null);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setNotice(
        nextActive
          ? `Enabled "${tag.label}". You can now attach it to categories.`
          : `Disabled "${tag.label}" and detached it from all categories.`,
      );
      router.refresh();
    });
  };

  const handleConfirmDelete = () => {
    if (!deleteTarget) return;
    const target = deleteTarget;
    setError(null);
    setNotice(null);
    setPendingTagId(target.id);
    startTransition(async () => {
      const res = await deleteCategoryTagAction(target.id);
      setPendingTagId(null);
      setDeleteTarget(null);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setNotice(`Deleted "${target.label}".`);
      router.refresh();
    });
  };

  const renderTagCard = (tag: CategoryTagDTO) => {
    const busy = isPending && pendingTagId === tag.id;
    return (
      <div
        key={tag.id}
        className="flex min-w-0 items-center justify-between gap-3 rounded-2xl border border-[#0B3048]/15 bg-white px-4 py-3 transition-all duration-150 hover:border-[#0B3048]/35 hover:bg-[#FAFBFD]"
      >
        <div className="min-w-0">
          <span
            style={{ backgroundColor: tag.bgColor, color: tag.textColor }}
            className="inline-block max-w-full truncate rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider shadow-2xs"
          >
            {tag.label}
          </span>
          <p className="mt-1.5 text-[11px] text-stone">
            {tag.active
              ? `${tag.categoryCount ?? 0} ${(tag.categoryCount ?? 0) === 1 ? "category" : "categories"}`
              : "Disabled · detached from categories"}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            disabled={busy}
            onClick={() => handleToggleActive(tag)}
            className="h-8 rounded-full border border-fog bg-bone/60 px-3 text-[11px] font-semibold text-ink transition-colors hover:bg-fog/70 disabled:opacity-50"
          >
            {busy ? "..." : tag.active ? "Disable" : "Enable"}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => setDeleteTarget(tag)}
            className="h-8 rounded-full border border-red-200 bg-red-50/80 px-3 text-[11px] font-semibold text-red-700 transition-colors hover:bg-red-100 disabled:opacity-50"
          >
            Delete
          </button>
        </div>
      </div>
    );
  };

  return (
    <section className="overflow-visible rounded-2xl border border-[#0B3048]/15 bg-white shadow-[0_10px_30px_-18px_rgba(11,48,72,0.2)]">
      <div className="flex flex-wrap items-center justify-between gap-4 p-5 sm:px-6">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <p className="eyebrow text-bush">BADGE LIBRARY</p>
            <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800 ring-1 ring-emerald-200">
              {enabledTags.length} enabled
            </span>
            {disabledTags.length > 0 && (
              <span className="rounded-full bg-stone-100 px-2.5 py-0.5 text-[11px] font-semibold text-stone-700 ring-1 ring-stone-200">
                {disabledTags.length} disabled
              </span>
            )}
          </div>
          <h2 className="mt-1 font-display text-lg font-semibold text-ink">
            Category Tags ({enabledTags.length})
          </h2>
          <p className="text-xs text-stone">
            Create reusable badges with custom colors. Disabling a tag removes it from all categories and hides it on customer tiles.
          </p>
        </div>
        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen((v) => !v)}
          className={`h-10 shrink-0 rounded-xl border px-4 text-xs font-bold transition-all duration-150 ${open ? "border-[#0B3048] bg-gradient-to-br from-[#0B3048] to-[#0E5468] text-white shadow-[0_8px_20px_-10px_rgba(11,48,72,0.45)]" : "border-[#0B3048]/15 bg-white text-[#0B3048] hover:border-[#0B3048]/35 hover:bg-[#FAFBFD]"}`}
        >
          {open ? "Hide Tags" : "Manage Tags"}
        </button>
      </div>

      {open && (
        <div className="space-y-6 border-t border-[#0B3048]/10 bg-[#FAFBFD] p-5 sm:p-6">
          {error && (
            <div role="alert" className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
              {error}
            </div>
          )}
          {notice && !error && (
            <div role="status" className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800">
              {notice}
            </div>
          )}

          <form onSubmit={handleCreate} className="grid gap-4 rounded-2xl border border-fog bg-white p-4 shadow-2xs md:grid-cols-12">
            <div className="min-w-0 md:col-span-4">
              <label className="block text-xs font-semibold text-ink">Tag label</label>
              <input
                type="text"
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                placeholder="e.g. WINTER READY"
                maxLength={32}
                required
                className="mt-1.5 h-10 w-full rounded-xl border border-fog bg-bone/30 px-3 text-sm text-ink focus:border-bush focus:bg-white focus:outline-none"
              />
            </div>

            <div className="min-w-0 md:col-span-5">
              <label className="block text-xs font-semibold text-ink">Color presets &amp; hex</label>
              <div className="mt-1.5 flex flex-wrap items-center gap-2">
                {TAG_COLOR_PRESETS.map((preset) => (
                  <button
                    key={preset.name}
                    type="button"
                    title={preset.name}
                    onClick={() => {
                      setBgColor(preset.bgColor);
                      setTextColor(autoContrast ? pickContrastingTextColor(preset.bgColor) : preset.textColor);
                    }}
                    style={{ backgroundColor: preset.bgColor }}
                    className="h-7 w-7 rounded-full border border-black/15 shadow-2xs transition-transform hover:scale-105"
                  />
                ))}
                <input
                  type="color"
                  aria-label="Tag background color"
                  value={bgColor}
                  onChange={(e) => handleBgChange(e.target.value)}
                  className="h-8 w-11 cursor-pointer rounded-lg border border-fog bg-white p-0.5"
                />
                <input
                  type="color"
                  aria-label="Tag text color"
                  value={textColor}
                  disabled={autoContrast}
                  onChange={(e) => setTextColor(e.target.value)}
                  className="h-8 w-11 cursor-pointer rounded-lg border border-fog bg-white p-0.5 disabled:opacity-50"
                />
              </div>
              <label className="mt-2 inline-flex items-center gap-2 text-[11px] text-stone">
                <input
                  type="checkbox"
                  checked={autoContrast}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    setAutoContrast(checked);
                    if (checked) setTextColor(pickContrastingTextColor(bgColor));
                  }}
                />
                Auto-contrast text color
              </label>
            </div>

            <div className="flex min-w-0 flex-col justify-between gap-2 md:col-span-3">
              <div>
                <span className="block text-xs font-semibold text-ink">Live preview</span>
                <span
                  style={{ backgroundColor: bgColor, color: textColor }}
                  className="mt-1.5 inline-block rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider shadow-2xs"
                >
                  {(label.trim() || "PREVIEW").toUpperCase()}
                </span>
              </div>
              <button
                type="submit"
                disabled={isPending}
                className="h-10 rounded-xl border border-[#0B3048] bg-gradient-to-br from-[#0B3048] to-[#0E5468] px-4 text-xs font-bold text-white shadow-[0_8px_20px_-10px_rgba(11,48,72,0.45)] transition-opacity hover:opacity-95 disabled:opacity-50"
              >
                {isPending ? "Saving..." : "Create Tag"}
              </button>
            </div>
          </form>

          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-ink">
                Enabled Tags ({enabledTags.length})
              </h3>
            </div>
            {enabledTags.length === 0 ? (
              <p className="rounded-2xl border border-dashed border-fog bg-white/70 px-4 py-3 text-xs text-stone">
                No enabled tags yet. Create one above or enable a tag below.
              </p>
            ) : (
              <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                {enabledTags.map(renderTagCard)}
              </div>
            )}
          </div>

          <div className="space-y-3 border-t border-fog pt-5">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-stone">
                Disabled Tags ({disabledTags.length})
              </h3>
            </div>
            {disabledTags.length === 0 ? (
              <p className="rounded-2xl border border-dashed border-fog bg-white/70 px-4 py-3 text-xs text-stone">
                No disabled tags.
              </p>
            ) : (
              <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3 opacity-85">
                {disabledTags.map(renderTagCard)}
              </div>
            )}
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        eyebrow="DELETE CATEGORY TAG"
        destructive
        title={deleteTarget ? `Delete "${deleteTarget.label}"?` : "Delete tag?"}
        message={
          deleteTarget
            ? `This permanently removes "${deleteTarget.label}" from ${deleteTarget.categoryCount ?? 0} category assignment(s) and hides it from customer fleet cards.`
            : ""
        }
        confirmLabel="Delete Tag"
        pending={isPending}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
      />
    </section>
  );
}
