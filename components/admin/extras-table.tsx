"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { formatNZD } from "@/lib/format";
import {
  createExtraAction,
  updateExtraAction,
  toggleExtraActiveAction,
  deleteExtraAction,
} from "@/app/(admin)/admin/(shell)/extras/actions";

type ExtraRow = {
  id: string;
  name: string;
  description: string | null;
  pricePerDay: number | null;
  flatPrice: number | null;
  active: boolean;
  sortOrder: number;
  usageCount: number;
  isReserved: boolean;
};

function priceLabel(row: ExtraRow): string {
  if (row.flatPrice !== null) return `${formatNZD(row.flatPrice)} flat`;
  if (row.pricePerDay !== null) return `${formatNZD(row.pricePerDay)}/day`;
  return "Not priced";
}

export function ExtrasTable({
  extras,
  canDelete,
}: {
  extras: ExtraRow[];
  canDelete: boolean;
}) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  function reset() {
    setError(null);
    setEditingId(null);
    setCreating(false);
  }

  function run(action: () => Promise<{ ok: true } | { ok: false; error: string }>, after?: () => void) {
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

  return (
    <div className="space-y-3">
      {error && (
        <p className="rounded-sm border border-error/40 bg-error/10 px-3 py-2 text-xs text-error">
          {error}
        </p>
      )}

      <div className="overflow-hidden rounded-sm border border-fog bg-white">
        <table className="w-full text-left text-sm">
          <thead className="bg-bone text-xs uppercase tracking-wider text-stone">
            <tr>
              <th className="p-3 w-16 text-right">#</th>
              <th className="p-3">Name</th>
              <th className="p-3">Price</th>
              <th className="p-3 text-center">Usage</th>
              <th className="p-3 text-center">Status</th>
              <th className="p-3"></th>
            </tr>
          </thead>
          <tbody>
            {extras.map((row) => (
              <tr key={row.id} className="border-t border-fog">
                <td className="p-3 text-right text-xs font-mono text-stone">
                  {row.sortOrder}
                </td>
                <td className="p-3">
                  <div className="flex items-center gap-2">
                    <span className="text-ink">{row.name}</span>
                    {row.isReserved && (
                      <span className="rounded-sm bg-info/10 px-1.5 py-0.5 text-[10px] uppercase tracking-wide text-info">
                        Reserved
                      </span>
                    )}
                  </div>
                  {row.description && (
                    <p className="mt-0.5 text-xs text-stone">{row.description}</p>
                  )}
                </td>
                <td className="p-3 text-xs price-mono text-ink">
                  {priceLabel(row)}
                </td>
                <td className="p-3 text-center text-xs text-stone">
                  {row.usageCount}
                </td>
                <td className="p-3 text-center">
                  <button
                    type="button"
                    onClick={() =>
                      run(
                        () => toggleExtraActiveAction(row.id),
                        reset,
                      )
                    }
                    disabled={pending || row.isReserved}
                    className={`rounded-sm px-2 py-0.5 text-[10px] uppercase tracking-wide ${
                      row.active
                        ? "bg-success/10 text-success hover:bg-success/20"
                        : "bg-fog text-stone hover:bg-fog/80"
                    } disabled:opacity-40`}
                  >
                    {row.active ? "Active" : "Inactive"}
                  </button>
                </td>
                <td className="p-3 text-right">
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setEditingId(row.id)}
                      disabled={pending || row.isReserved}
                      className="text-xs font-medium text-rust hover:underline disabled:opacity-40 disabled:no-underline"
                    >
                      Edit
                    </button>
                    {canDelete && !row.isReserved && (
                      <button
                        type="button"
                        onClick={() => {
                          if (
                            confirm(
                              `Delete "${row.name}"? Only allowed if usage is 0.`,
                            )
                          ) {
                            run(() => deleteExtraAction(row.id), reset);
                          }
                        }}
                        disabled={pending || row.usageCount > 0}
                        title={
                          row.usageCount > 0
                            ? `Cannot delete: used in ${row.usageCount} booking(s)`
                            : "Delete"
                        }
                        className="text-xs font-medium text-error hover:underline disabled:opacity-40 disabled:no-underline"
                      >
                        Delete
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {creating ? (
        <ExtraForm onCancel={reset} />
      ) : editingId ? (
        <ExtraForm
          extra={extras.find((e) => e.id === editingId)!}
          onCancel={reset}
        />
      ) : (
        <button
          type="button"
          onClick={() => setCreating(true)}
          className="rounded-sm bg-rust px-4 py-2 text-sm font-medium text-white hover:bg-rust-dark"
        >
          + Add extra
        </button>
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
  const [pricingType, setPricingType] = useState<"per_day" | "flat">(
    extra?.flatPrice !== null && extra?.flatPrice !== undefined
      ? "flat"
      : "per_day",
  );
  const [price, setPrice] = useState(
    extra
      ? ((extra.flatPrice ?? extra.pricePerDay ?? 0) / 100).toFixed(2)
      : "0.00",
  );
  const [sortOrder, setSortOrder] = useState(String(extra?.sortOrder ?? 0));
  const [active, setActive] = useState(extra?.active ?? true);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const router = useRouter();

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
      flatPrice: pricingType === "flat" ? priceCents : null,
      sortOrder: parseInt(sortOrder, 10) || 0,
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
    <form onSubmit={submit} className="rounded-sm border border-fog bg-white p-5 space-y-4">
      <p className="eyebrow">{extra ? "Edit extra" : "New extra"}</p>

      <div>
        <label className="mb-1 block text-xs font-medium text-stone">Name</label>
        <input
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
          maxLength={60}
          className="w-full rounded-sm border border-fog bg-bone px-3 py-2 text-sm"
        />
      </div>

      <div>
        <label className="mb-1 block text-xs font-medium text-stone">Description (optional)</label>
        <input
          type="text"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          maxLength={200}
          className="w-full rounded-sm border border-fog bg-bone px-3 py-2 text-sm"
        />
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="mb-1 block text-xs font-medium text-stone">Pricing</label>
          <select
            value={pricingType}
            onChange={(e) => setPricingType(e.target.value as "per_day" | "flat")}
            className="w-full rounded-sm border border-fog bg-bone px-3 py-2 text-sm"
          >
            <option value="per_day">Per day</option>
            <option value="flat">Flat (one-time)</option>
          </select>
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-stone">
            {pricingType === "per_day" ? "Price per day (NZD)" : "Flat price (NZD)"}
          </label>
          <input
            type="number"
            min={0}
            max={10000}
            step={0.01}
            value={price}
            onChange={(e) => setPrice(e.target.value)}
            required
            className="w-full rounded-sm border border-fog bg-bone px-3 py-2 text-sm price-mono"
          />
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="mb-1 block text-xs font-medium text-stone">Sort order</label>
          <input
            type="number"
            min={0}
            value={sortOrder}
            onChange={(e) => setSortOrder(e.target.value)}
            className="w-full rounded-sm border border-fog bg-bone px-3 py-2 text-sm"
          />
          <p className="mt-1 text-[11px] text-stone">Lower numbers appear first.</p>
        </div>
        <div className="flex items-end">
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={active}
              onChange={(e) => setActive(e.target.checked)}
              className="h-4 w-4"
            />
            Active (visible to customers)
          </label>
        </div>
      </div>

      {error && (
        <p className="rounded-sm border border-error/40 bg-error/10 px-3 py-2 text-xs text-error">
          {error}
        </p>
      )}

      <div className="flex justify-end gap-2">
        <button
          type="button"
          onClick={onCancel}
          disabled={pending}
          className="rounded-sm border border-ink px-4 py-2 text-sm font-medium text-ink hover:bg-ink hover:text-bone disabled:opacity-60"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={pending}
          className="rounded-sm bg-rust px-4 py-2 text-sm font-medium text-white hover:bg-rust-dark disabled:opacity-60"
        >
          {pending ? "Saving..." : extra ? "Save" : "Create"}
        </button>
      </div>
    </form>
  );
}
