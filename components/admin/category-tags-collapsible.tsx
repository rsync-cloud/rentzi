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
      setNotice(`Created badge "${trimmed.toUpperCase()}".`);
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
          ? `Enabled "${tag.label}". Available in the category drawer.`
          : `Disabled "${tag.label}" and detached it from categories.`,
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
        className="flex min-w-0 items-center justify-between gap-3 rounded-2xl border border-[#0B3048]/12 bg-white px-4 py-3.5 shadow-[0_6px_20px_-14px_rgba(11,48,72,0.3)] transition-all hover:border-[#0E5468]/40"
      >
        <div className="min-w-0">
          <span
            style={{ backgroundColor: tag.bgColor, color: tag.textColor }}
            className="inline-flex max-w-full items-center gap-1.5 truncate rounded-full px-3 py-1 text-[10px] font-bold uppercase tracking-[0.08em]"
          >
            <span className="h-1.5 w-1.5 rounded-full bg-current opacity-75" />
            {tag.label}
          </span>
          <p className="mt-1.5 text-[11px] font-medium text-stone">
            {tag.active
              ? `${tag.categoryCount ?? 0} ${(tag.categoryCount ?? 0) === 1 ? "category" : "categories"}`
              : "Disabled · hidden from storefront"}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            disabled={busy}
            onClick={() => handleToggleActive(tag)}
            className="h-8 rounded-full border border-[#0B3048]/15 bg-[#FAFBFD] px-3 text-[11px] font-semibold text-[#0B3048] transition-colors hover:bg-[#0B3048] hover:text-white disabled:opacity-50"
          >
            {busy ? "…" : tag.active ? "Disable" : "Enable"}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => setDeleteTarget(tag)}
            className="h-8 rounded-full border border-rose-200 bg-rose-50/70 px-3 text-[11px] font-semibold text-rose-700 transition-colors hover:bg-rose-100 disabled:opacity-50"
          >
            Delete
          </button>
        </div>
      </div>
    );
  };

  return (
    <section className="overflow-visible rounded-3xl border border-[#0B3048]/15 bg-white shadow-[0_14px_34px_-20px_rgba(11,48,72,0.28)]">
      <div className="flex flex-wrap items-center justify-between gap-4 bg-gradient-to-r from-[#0B3048] via-[#0E5468] to-[#0B3048] px-6 py-4 text-white rounded-t-3xl">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-[#B9F12F] px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-[0.12em] text-[#0B3048]">
              Badge Library
            </span>
            <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-[11px] font-semibold text-white">
              {enabledTags.length} active
            </span>
            {disabledTags.length > 0 && (
              <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-[11px] font-medium text-white/80">
                {disabledTags.length} disabled
              </span>
            )}
          </div>
          <h2 className="mt-1.5 font-display text-base font-bold tracking-tight">
            Reusable Fleet Badges
          </h2>
        </div>
        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen((v) => !v)}
          className="h-10 shrink-0 rounded-full bg-[#B9F12F] px-4 text-xs font-extrabold text-[#0B3048] shadow-sm transition-transform hover:scale-[1.02]"
        >
          {open ? "Collapse Library" : "Manage Badges"}
        </button>
      </div>

      {open && (
        <div className="space-y-6 bg-[#FAFBFD] p-5 sm:p-6 rounded-b-3xl">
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

          <form onSubmit={handleCreate} className="grid gap-4 rounded-2xl border border-fog bg-white p-5 shadow-2xs md:grid-cols-12">
            <div className="min-w-0 md:col-span-4">
              <label className="block text-[11px] font-bold uppercase tracking-wider text-[#0B3048]">
                Badge label
              </label>
              <input
                type="text"
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                placeholder="e.g. EV READY"
                maxLength={32}
                required
                className="mt-1.5 h-10 w-full rounded-xl border border-fog bg-[#FAFBFD] px-3.5 text-sm text-ink focus:border-[#0E5468] focus:bg-white focus:outline-none"
              />
            </div>

            <div className="min-w-0 md:col-span-5">
              <label className="block text-[11px] font-bold uppercase tracking-wider text-[#0B3048]">
                Presets &amp; contrast
              </label>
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
                    className="h-7 w-7 rounded-full border border-black/15 transition-transform hover:scale-110"
                  />
                ))}
                <input
                  type="color"
                  aria-label="Badge background color"
                  value={bgColor}
                  onChange={(e) => handleBgChange(e.target.value)}
                  className="h-8 w-10 cursor-pointer rounded-lg border border-fog bg-white p-0.5"
                />
                <input
                  type="color"
                  aria-label="Badge text color"
                  value={textColor}
                  disabled={autoContrast}
                  onChange={(e) => setTextColor(e.target.value)}
                  className="h-8 w-10 cursor-pointer rounded-lg border border-fog bg-white p-0.5 disabled:opacity-40"
                />
              </div>
              <label className="mt-2 inline-flex items-center gap-2 text-[11px] font-medium text-stone">
                <input
                  type="checkbox"
                  checked={autoContrast}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    setAutoContrast(checked);
                    if (checked) setTextColor(pickContrastingTextColor(bgColor));
                  }}
                  className="accent-[#0B3048]"
                />
                Auto-contrast text color
              </label>
            </div>

            <div className="flex min-w-0 flex-col justify-between gap-2.5 md:col-span-3">
              <div>
                <span className="block text-[11px] font-bold uppercase tracking-wider text-[#0B3048]">
                  Live preview
                </span>
                <span
                  style={{ backgroundColor: bgColor, color: textColor }}
                  className="mt-1.5 inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[10px] font-bold uppercase tracking-[0.08em]"
                >
                  <span className="h-1.5 w-1.5 rounded-full bg-current opacity-75" />
                  {(label.trim() || "PREVIEW").toUpperCase()}
                </span>
              </div>
              <button
                type="submit"
                disabled={isPending}
                className="h-10 rounded-full bg-[#0B3048] px-4 text-xs font-bold text-[#B9F12F] transition-opacity hover:opacity-95 disabled:opacity-50"
              >
                {isPending ? "Saving…" : "Create badge"}
              </button>
            </div>
          </form>

          <div className="space-y-3">
            <h3 className="text-[11px] font-bold uppercase tracking-wider text-[#0B3048]">
              Active badges ({enabledTags.length})
            </h3>
            {enabledTags.length === 0 ? (
              <p className="rounded-2xl border border-dashed border-fog bg-white px-4 py-3 text-xs text-stone">
                No active badges yet.
              </p>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {enabledTags.map(renderTagCard)}
              </div>
            )}
          </div>

          {disabledTags.length > 0 && (
            <div className="space-y-3 border-t border-fog pt-5">
              <h3 className="text-[11px] font-bold uppercase tracking-wider text-stone">
                Disabled badges ({disabledTags.length})
              </h3>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 opacity-85">
                {disabledTags.map(renderTagCard)}
              </div>
            </div>
          )}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        eyebrow="DELETE BADGE"
        destructive
        title={deleteTarget ? `Delete "${deleteTarget.label}"?` : "Delete badge?"}
        message={
          deleteTarget
            ? `Remove "${deleteTarget.label}" from ${deleteTarget.categoryCount ?? 0} category assignment(s) and hide it from customer fleet cards.`
            : ""
        }
        confirmLabel="Delete badge"
        pending={isPending}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
      />
    </section>
  );
}
