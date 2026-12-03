"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { formatNZD } from "@/lib/format";
import { CustomDropdown } from "@/components/customer/custom-dropdown";
import { FieldHint } from "@/components/ui/field-hint";
import {
  createExtraAction,
  updateExtraAction,
  reorderExtrasAction,
  toggleExtraActiveAction,
  deleteExtraAction,
} from "@/app/(admin)/admin/(shell)/extras/actions";

type ExtraRow = {
  id: string;
  name: string;
  description: string | null;
  pricePerDay: number | null;
  pricePerHour: number | null;
  flatPrice: number | null;
  active: boolean;
  sortOrder: number;
  usageCount: number;
  isReserved: boolean;
};

type PricingMode = "per_day" | "per_hour" | "flat";

type PendingReorder = {
  nextRows: ExtraRow[];
  movedItem: ExtraRow;
  oldPosition: number;
  newPosition: number;
};

function inferPricingMode(row?: ExtraRow): PricingMode {
  if (!row) return "per_day";
  if (row.flatPrice !== null && row.flatPrice !== undefined) return "flat";
  if (row.pricePerHour !== null && row.pricePerHour !== undefined) return "per_hour";
  return "per_day";
}

function priceLabel(row: ExtraRow): string {
  if (row.flatPrice !== null && row.flatPrice !== undefined) return `${formatNZD(row.flatPrice)} flat`;
  if (row.pricePerHour !== null && row.pricePerHour !== undefined) return `${formatNZD(row.pricePerHour)}/hr`;
  if (row.pricePerDay !== null && row.pricePerDay !== undefined) return `${formatNZD(row.pricePerDay)}/day`;
  return "Not priced";
}

function sortExtrasWithRules(rows: ExtraRow[]): ExtraRow[] {
  const pinned = rows.filter((r) => r.isReserved);
  const activeMovable = rows.filter((r) => !r.isReserved && r.active);
  const inactiveMovable = rows.filter((r) => !r.isReserved && !r.active);
  return [...pinned, ...activeMovable, ...inactiveMovable];
}

export function ExtrasTable({
  extras,
  canDelete,
}: {
  extras: ExtraRow[];
  canDelete: boolean;
}) {
  const router = useRouter();
  const orderedSource = useMemo(() => sortExtrasWithRules(extras), [extras]);

  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [statusTarget, setStatusTarget] = useState<ExtraRow | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ExtraRow | null>(null);
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dragOverId, setDragOverId] = useState<string | null>(null);
  const [pendingReorder, setPendingReorder] = useState<PendingReorder | null>(null);
  const formRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (creating || editingId) {
      formRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
  }, [creating, editingId]);

  function reset() {
    setError(null);
    setEditingId(null);
    setCreating(false);
    setStatusTarget(null);
    setDeleteTarget(null);
    setPendingReorder(null);
    setDraggedId(null);
    setDragOverId(null);
  }

  function run(
    action: () => Promise<{ ok: true } | { ok: false; error: string }>,
    after?: () => void,
  ) {
    setError(null);
    startTransition(async () => {
      const res = await action();
      if (!res.ok) {
        setError(res.error);
        return;
      }
      after?.();
      router.refresh();
    });
  }

  function handleDropOnRow(targetId: string) {
    const sourceId = draggedId;
    setDraggedId(null);
    setDragOverId(null);
    if (!sourceId || sourceId === targetId) return;

    const sourceIdx = orderedSource.findIndex((r) => r.id === sourceId);
    const targetIdx = orderedSource.findIndex((r) => r.id === targetId);
    if (sourceIdx === -1 || targetIdx === -1) return;

    const sourceRow = orderedSource[sourceIdx];
    const targetRow = orderedSource[targetIdx];

    if (sourceRow.isReserved || targetRow.isReserved) {
      setError("Additional driver and After-hours pickup / drop-off stay fixed at the top.");
      return;
    }
    if (!sourceRow.active || !targetRow.active) {
      setError("Inactive extras automatically move to the end and cannot be manually positioned among active rows.");
      return;
    }

    const activeMovable = orderedSource.filter((r) => !r.isReserved && r.active);
    const fromMovableIdx = activeMovable.findIndex((r) => r.id === sourceId);
    const toMovableIdx = activeMovable.findIndex((r) => r.id === targetId);
    if (fromMovableIdx === -1 || toMovableIdx === -1 || fromMovableIdx === toMovableIdx) {
      return;
    }

    const copy = [...activeMovable];
    const [moved] = copy.splice(fromMovableIdx, 1);
    copy.splice(toMovableIdx, 0, moved);

    const nextRows = sortExtrasWithRules([
      ...orderedSource.filter((r) => r.isReserved),
      ...copy,
      ...orderedSource.filter((r) => !r.isReserved && !r.active),
    ]);

    setPendingReorder({
      nextRows,
      movedItem: moved,
      oldPosition: fromMovableIdx + 1,
      newPosition: toMovableIdx + 1,
    });
  }

  const activeFormExtra = editingId ? extras.find((e) => e.id === editingId) : undefined;
  const activeMovableIds = orderedSource
    .filter((r) => !r.isReserved && r.active)
    .map((r) => r.id);

  return (
    <div className="space-y-4">
      {error && (
        <p
          role="alert"
          className="rounded-2xl border border-rose-300 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-900"
        >
          {error}
        </p>
      )}

      {(creating || activeFormExtra) && (
        <div ref={formRef}>
          <ExtraForm
            key={activeFormExtra ? `edit-${activeFormExtra.id}` : "create-new"}
            extra={activeFormExtra}
            onCancel={reset}
          />
        </div>
      )}

      <div className="overflow-x-auto rounded-3xl border border-fog bg-white shadow-xs">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-fog bg-bone/80 text-[11px] font-semibold uppercase tracking-wider text-stone">
            <tr>
              <th className="w-20 p-3.5 text-center">Order</th>
              <th className="p-3.5">Name</th>
              <th className="p-3.5">
                <span className="inline-flex items-center">
                  Price
                  <FieldHint text="Supports per-day, per-hour (for hourly add-ons or late returns), or one-time flat rates." />
                </span>
              </th>
              <th className="p-3.5 text-center">Usage</th>
              <th className="p-3.5 text-center">Status</th>
              <th className="p-3.5 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-fog/70">
            {orderedSource.map((row) => {
              const movableIndex =
                !row.isReserved && row.active ? activeMovableIds.indexOf(row.id) : -1;
              const canDrag = !row.isReserved && row.active && !pending;
              const isDragOver = dragOverId === row.id && draggedId !== row.id;

              return (
                <tr
                  key={row.id}
                  draggable={canDrag}
                  onDragStart={() => {
                    if (!canDrag) return;
                    setError(null);
                    setDraggedId(row.id);
                  }}
                  onDragOver={(e) => {
                    if (!draggedId || draggedId === row.id) return;
                    e.preventDefault();
                    if (dragOverId !== row.id) setDragOverId(row.id);
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    handleDropOnRow(row.id);
                  }}
                  onDragEnd={() => {
                    setDraggedId(null);
                    setDragOverId(null);
                  }}
                  className={`transition-colors ${
                    isDragOver ? "bg-rust/10 ring-1 ring-inset ring-rust/40" : "hover:bg-bone/30"
                  } ${draggedId === row.id ? "opacity-60" : ""}`}
                >
                  <td className="p-3.5 text-center font-mono text-xs text-stone">
                    <div className="inline-flex items-center justify-center gap-1.5">
                      {row.isReserved ? (
                        <span
                          title="Pinned at top (no sort number)"
                          className="rounded-lg px-1.5 py-0.5 text-xs font-semibold text-stone/70"
                        >
                          &mdash;
                        </span>
                      ) : canDrag ? (
                        <>
                          <span
                            title="Drag row to reorder"
                            aria-label={`Drag ${row.name} to reorder`}
                            className="cursor-grab rounded-lg px-1.5 py-0.5 text-sm font-bold text-stone hover:bg-bone hover:text-ink active:cursor-grabbing"
                          >
                            &#8942;&#8942;
                          </span>
                          <span>{movableIndex + 1}</span>
                        </>
                      ) : (
                        <span
                          title="Inactive extras sit at the end"
                          className="rounded-lg px-1.5 py-0.5 text-[10px] font-semibold uppercase text-stone/70"
                        >
                          End
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="p-3.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-ink">{row.name}</span>
                      {row.isReserved && (
                        <span className="rounded-full bg-sky-100 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-sky-900">
                          Pinned Top
                        </span>
                      )}
                    </div>
                    {row.description && (
                      <p className="mt-0.5 text-xs text-stone">{row.description}</p>
                    )}
                  </td>
                  <td className="whitespace-nowrap p-3.5 price-mono text-xs font-semibold text-ink">
                    {priceLabel(row)}
                  </td>
                  <td className="p-3.5 text-center text-xs font-medium text-stone">
                    {row.usageCount}
                  </td>
                  <td className="p-3.5 text-center">
                    <button
                      type="button"
                      onClick={() => setStatusTarget(row)}
                      disabled={pending || row.isReserved}
                      title={
                        row.isReserved
                          ? "Reserved extra status is managed automatically"
                          : `Click to change status from ${row.active ? "Active" : "Inactive"}`
                      }
                      className={`rounded-full px-3 py-0.5 text-[10px] font-bold uppercase tracking-wide transition-colors ${
                        row.active
                          ? "bg-emerald-100 text-emerald-900 hover:bg-emerald-200"
                          : "bg-fog text-stone hover:bg-fog/80"
                      } disabled:cursor-not-allowed disabled:opacity-50`}
                    >
                      {row.active ? "Active" : "Inactive"}
                    </button>
                  </td>
                  <td className="whitespace-nowrap p-3.5 text-right">
                    <div className="inline-flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setError(null);
                          setCreating(false);
                          setEditingId(row.id);
                        }}
                        disabled={pending}
                        className="rounded-full border border-fog bg-bone px-3.5 py-1.5 text-xs font-semibold text-ink transition-colors hover:border-rust hover:text-rust disabled:opacity-40"
                      >
                        {row.isReserved ? "Edit rate" : "Edit"}
                      </button>
                      {canDelete && !row.isReserved && (
                        <button
                          type="button"
                          onClick={() => {
                            setError(null);
                            setDeleteTarget(row);
                          }}
                          disabled={pending || row.usageCount > 0}
                          title={
                            row.usageCount > 0
                              ? `Cannot delete: used in ${row.usageCount} booking(s)`
                              : `Delete ${row.name}`
                          }
                          className="rounded-full border border-rose-300 bg-rose-50 px-3.5 py-1.5 text-xs font-semibold text-rose-900 transition-colors hover:bg-rose-600 hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
                        >
                          Delete
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {!creating && !activeFormExtra && (
        <button
          type="button"
          onClick={() => {
            setError(null);
            setEditingId(null);
            setCreating(true);
          }}
          className="rounded-full bg-rust px-5 py-2.5 text-sm font-semibold text-white shadow-2xs transition-colors hover:bg-rust-dark"
        >
          + Add extra
        </button>
      )}

      {pendingReorder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4 backdrop-blur-[2px]">
          <div className="w-full max-w-md rounded-3xl border border-fog bg-white p-6 shadow-xl">
            <p className="eyebrow text-rust">CONFIRM ORDER CHANGE</p>
            <h3 className="mt-1 font-display text-lg font-semibold text-ink">
              Update display order?
            </h3>
            <dl className="mt-4 space-y-2 rounded-2xl border border-fog bg-bone/70 p-4 text-xs">
              <div className="flex justify-between gap-3">
                <dt className="text-stone">Moved item</dt>
                <dd className="font-semibold text-ink">{pendingReorder.movedItem.name}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-stone">Active position</dt>
                <dd className="price-mono font-semibold text-ink">
                  #{pendingReorder.oldPosition} &rarr; #{pendingReorder.newPosition}
                </dd>
              </div>
              <div className="pt-1">
                <dt className="mb-1 text-stone">New sequence</dt>
                <dd className="space-y-1">
                  {pendingReorder.nextRows.map((item) => {
                    const activePos =
                      !item.isReserved && item.active
                        ? pendingReorder.nextRows
                            .filter((r) => !r.isReserved && r.active)
                            .findIndex((r) => r.id === item.id) + 1
                        : null;
                    return (
                      <div
                        key={item.id}
                        className="flex items-center justify-between rounded-xl bg-white px-2.5 py-1 text-[11px]"
                      >
                        <span className="truncate font-medium text-ink">
                          <span className="mr-1.5 font-mono text-stone">
                            {item.isReserved ? "—" : activePos !== null ? `${activePos}.` : "End"}
                          </span>
                          {item.name}
                        </span>
                        <span className="ml-2 rounded-full bg-bone px-2 py-0.5 text-[10px] font-semibold text-stone">
                          {item.isReserved ? "Pinned" : item.active ? "Active" : "Inactive"}
                        </span>
                      </div>
                    );
                  })}
                </dd>
              </div>
            </dl>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPendingReorder(null)}
                disabled={pending}
                className="rounded-full border border-fog bg-bone px-4 py-2 text-xs font-semibold text-ink transition-colors hover:border-stone hover:bg-white disabled:opacity-60"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() =>
                  run(
                    () => reorderExtrasAction(pendingReorder.nextRows.map((r) => r.id)),
                    () => setPendingReorder(null),
                  )
                }
                disabled={pending}
                className="rounded-full bg-rust px-4 py-2 text-xs font-semibold text-white shadow-2xs transition-colors hover:bg-rust-dark disabled:opacity-60"
              >
                {pending ? "Saving…" : "Confirm order"}
              </button>
            </div>
          </div>
        </div>
      )}

      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4 backdrop-blur-[2px]">
          <div className="w-full max-w-md rounded-3xl border border-fog bg-white p-6 shadow-xl">
            <p className="eyebrow text-rose-700">CONFIRM DELETION</p>
            <h3 className="mt-1 font-display text-lg font-semibold text-ink">
              Delete &ldquo;{deleteTarget.name}&rdquo;?
            </h3>
            <p className="mt-1 text-xs text-stone">
              This permanently removes the extra from the catalog. Only unused extras with 0 bookings can be deleted.
            </p>
            <dl className="mt-4 space-y-2 rounded-2xl border border-fog bg-bone/70 p-4 text-xs">
              <div className="flex justify-between gap-3">
                <dt className="text-stone">Name</dt>
                <dd className="font-semibold text-ink">{deleteTarget.name}</dd>
              </div>
              {deleteTarget.description && (
                <div className="flex justify-between gap-3">
                  <dt className="text-stone">Description</dt>
                  <dd className="max-w-[220px] truncate text-right text-ink">
                    {deleteTarget.description}
                  </dd>
                </div>
              )}
              <div className="flex justify-between gap-3">
                <dt className="text-stone">Pricing</dt>
                <dd className="price-mono font-semibold text-ink">{priceLabel(deleteTarget)}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-stone">Current status</dt>
                <dd className="font-semibold text-ink">
                  {deleteTarget.active ? "Active" : "Inactive"}
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-stone">Booking usage</dt>
                <dd className="price-mono font-semibold text-ink">
                  {deleteTarget.usageCount} {deleteTarget.usageCount === 1 ? "booking" : "bookings"}
                </dd>
              </div>
            </dl>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                disabled={pending}
                className="rounded-full border border-fog bg-bone px-4 py-2 text-xs font-semibold text-ink transition-colors hover:border-stone hover:bg-white disabled:opacity-60"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() =>
                  run(
                    () => deleteExtraAction(deleteTarget.id),
                    () => setDeleteTarget(null),
                  )
                }
                disabled={pending || deleteTarget.usageCount > 0}
                className="rounded-full bg-rose-600 px-4 py-2 text-xs font-semibold text-white shadow-2xs transition-colors hover:bg-rose-700 disabled:opacity-60"
              >
                {pending ? "Deleting…" : "Confirm Delete"}
              </button>
            </div>
          </div>
        </div>
      )}

      {statusTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4 backdrop-blur-[2px]">
          <div className="w-full max-w-md rounded-3xl border border-fog bg-white p-6 shadow-xl">
            <p className="eyebrow text-rust">CONFIRM STATUS CHANGE</p>
            <h3 className="mt-1 font-display text-lg font-semibold text-ink">
              {statusTarget.active ? "Deactivate extra?" : "Activate extra?"}
            </h3>
            <dl className="mt-4 space-y-2 rounded-2xl border border-fog bg-bone/70 p-4 text-xs">
              <div className="flex justify-between gap-3">
                <dt className="text-stone">Extra</dt>
                <dd className="font-semibold text-ink">{statusTarget.name}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-stone">Pricing</dt>
                <dd className="price-mono font-semibold text-ink">{priceLabel(statusTarget)}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-stone">Status change</dt>
                <dd className="font-semibold text-ink">
                  {statusTarget.active ? "Active" : "Inactive"} &rarr;{" "}
                  <span className={statusTarget.active ? "text-stone" : "text-emerald-800"}>
                    {statusTarget.active ? "Inactive" : "Active"}
                  </span>
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-stone">Ordering effect</dt>
                <dd className="text-ink">
                  {statusTarget.active
                    ? "Moves to the end of the list and hides from bookings"
                    : "Returns to active list and shows on booking form"}
                </dd>
              </div>
            </dl>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setStatusTarget(null)}
                disabled={pending}
                className="rounded-full border border-fog bg-bone px-4 py-2 text-xs font-semibold text-ink transition-colors hover:border-stone hover:bg-white disabled:opacity-60"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() =>
                  run(
                    () => toggleExtraActiveAction(statusTarget.id),
                    () => setStatusTarget(null),
                  )
                }
                disabled={pending}
                className="rounded-full bg-rust px-4 py-2 text-xs font-semibold text-white shadow-2xs transition-colors hover:bg-rust-dark disabled:opacity-60"
              >
                {pending
                  ? "Updating…"
                  : statusTarget.active
                    ? "Confirm Inactive"
                    : "Confirm Active"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function ExtraForm({
  extra,
  onCancel,
}: {
  extra?: ExtraRow;
  onCancel: () => void;
}) {
  const [name, setName] = useState(extra?.name ?? "");
  const [description, setDescription] = useState(extra?.description ?? "");
  const [pricingType, setPricingType] = useState<PricingMode>(() => inferPricingMode(extra));
  const [price, setPrice] = useState(
    extra
      ? ((extra.flatPrice ?? extra.pricePerHour ?? extra.pricePerDay ?? 0) / 100).toFixed(2)
      : "0.00",
  );
  const [active, setActive] = useState(extra?.active ?? true);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const router = useRouter();

  const isReserved = Boolean(extra?.isReserved);

  const priceInputLabel =
    pricingType === "flat"
      ? "Flat price (NZD)"
      : pricingType === "per_hour"
        ? "Price per hour (NZD)"
        : "Price per day (NZD)";

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const priceCents = Math.round(parseFloat(price) * 100);
    if (!Number.isFinite(priceCents) || priceCents < 0 || priceCents > 1_000_000) {
      setError("Enter a valid price between $0.00 and $10,000.00");
      return;
    }

    const payload = {
      name: name.trim(),
      description: description.trim() || null,
      pricePerDay: pricingType === "per_day" ? priceCents : null,
      pricePerHour: pricingType === "per_hour" ? priceCents : null,
      flatPrice: pricingType === "flat" ? priceCents : null,
      sortOrder: extra?.sortOrder ?? 0,
      active,
    };

    startTransition(async () => {
      const res = extra
        ? await updateExtraAction(extra.id, payload)
        : await createExtraAction(payload);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      onCancel();
      router.refresh();
    });
  }

  return (
    <form
      onSubmit={submit}
      className="space-y-4 rounded-3xl border border-fog bg-white p-5 shadow-xs sm:p-6"
    >
      <p className="eyebrow text-rust">{extra ? `Edit: ${extra.name}` : "New extra"}</p>

      <div>
        <label className="mb-1.5 block text-xs font-medium text-stone">Name</label>
        <input
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          disabled={isReserved}
          required
          maxLength={60}
          className="w-full rounded-2xl border border-fog bg-bone/70 px-3.5 py-2.5 text-sm text-ink transition-colors focus:border-rust focus:bg-white focus:outline-none focus:ring-2 focus:ring-rust/25 disabled:opacity-60"
        />
      </div>

      <div>
        <label className="mb-1.5 block text-xs font-medium text-stone">
          Description (optional)
        </label>
        <input
          type="text"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          maxLength={200}
          className="w-full rounded-2xl border border-fog bg-bone/70 px-3.5 py-2.5 text-sm text-ink transition-colors focus:border-rust focus:bg-white focus:outline-none focus:ring-2 focus:ring-rust/25"
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <span className="mb-1.5 flex items-center text-xs font-medium text-stone">
            Pricing unit
            <FieldHint text="Choose Per day for daily add-ons, Per hour for hourly items like late returns, or Flat for one-time fees." />
          </span>
          <CustomDropdown
            ariaLabel="Pricing unit"
            value={pricingType}
            onChange={(val) => setPricingType(val as PricingMode)}
            options={[
              { value: "per_day", label: "Per day" },
              { value: "per_hour", label: "Per hour" },
              { value: "flat", label: "Flat (one-time)" },
            ]}
          />
        </div>
        <div>
          <label className="mb-1.5 block text-xs font-medium text-stone">
            {priceInputLabel}
          </label>
          <input
            type="number"
            min={0}
            max={10000}
            step={0.01}
            value={price}
            onChange={(e) => setPrice(e.target.value)}
            required
            className="w-full rounded-2xl border border-fog bg-bone/70 px-3.5 py-2.5 text-sm font-semibold text-ink price-mono transition-colors focus:border-rust focus:bg-white focus:outline-none focus:ring-2 focus:ring-rust/25"
          />
        </div>
      </div>

      <div>
        <span className="mb-1.5 block text-xs font-medium text-stone">Visibility</span>
        <label className="flex min-h-[42px] items-center gap-2.5 rounded-2xl border border-fog bg-bone/50 px-3.5 py-2.5 text-sm text-ink">
          <input
            type="checkbox"
            checked={active}
            onChange={(e) => setActive(e.target.checked)}
            disabled={isReserved}
            className="h-4 w-4 shrink-0 accent-rust disabled:opacity-60"
          />
          <span>Active (visible to customers)</span>
        </label>
      </div>

      {error && (
        <p
          role="alert"
          className="rounded-2xl border border-rose-300 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-900"
        >
          {error}
        </p>
      )}

      <div className="flex justify-end gap-2 pt-1">
        <button
          type="button"
          onClick={onCancel}
          disabled={pending}
          className="rounded-full border border-fog bg-bone px-4 py-2 text-xs font-semibold text-ink transition-colors hover:border-stone hover:bg-white disabled:opacity-60"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={pending}
          className="rounded-full bg-rust px-5 py-2 text-xs font-semibold text-white shadow-2xs transition-colors hover:bg-rust-dark disabled:opacity-60"
        >
          {pending ? "Saving…" : extra ? "Save" : "Create"}
        </button>
      </div>
    </form>
  );
}
