"use client";

import { useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { saveBusinessHoursAction } from "@/app/(admin)/admin/(shell)/settings/actions";
import { TimePicker } from "@/components/customer/time-picker";

const DAYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"] as const;
const DAY_LABEL: Record<(typeof DAYS)[number], string> = {
  mon: "Monday",
  tue: "Tuesday",
  wed: "Wednesday",
  thu: "Thursday",
  fri: "Friday",
  sat: "Saturday",
  sun: "Sunday",
};

type Hours = Record<string, Record<(typeof DAYS)[number], [string, string]>>;

export function BusinessHoursForm({
  initialHours,
}: {
  initialHours: Record<string, unknown>;
}) {
  const router = useRouter();
  const [snapshot] = useState<Hours>(() => structuredClone(initialHours as unknown as Hours));
  const [hours, setHours] = useState<Hours>(() => structuredClone(initialHours as unknown as Hours));
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [pending, startTransition] = useTransition();
  const dialogRef = useRef<HTMLDialogElement>(null);

  const changes = useMemo(() => {
    const list: Array<{ label: string; before: string; after: string }> = [];
    const locs = Array.from(new Set([...Object.keys(snapshot), ...Object.keys(hours)]));
    for (const loc of locs) {
      for (const day of DAYS) {
        const prev = snapshot[loc]?.[day] ?? ["07:00", "21:00"];
        const curr = hours[loc]?.[day] ?? ["07:00", "21:00"];
        if (prev[0] !== curr[0] || prev[1] !== curr[1]) {
          list.push({
            label: `${loc} · ${DAY_LABEL[day]}`,
            before: `${prev[0]} – ${prev[1]}`,
            after: `${curr[0]} – ${curr[1]}`,
          });
        }
      }
    }
    return list;
  }, [snapshot, hours]);

  const isDirty = changes.length > 0;

  function updateDay(loc: string, day: (typeof DAYS)[number], idx: 0 | 1, val: string) {
    setSuccess(false);
    setHours((h) => ({
      ...h,
      [loc]: {
        ...h[loc],
        [day]: [
          idx === 0 ? val : h[loc]?.[day]?.[0] ?? "07:00",
          idx === 1 ? val : h[loc]?.[day]?.[1] ?? "21:00",
        ] as [string, string],
      },
    }));
  }

  function openConfirm(e: React.FormEvent) {
    e.preventDefault();
    if (!isDirty) return;
    setError(null);
    dialogRef.current?.showModal();
  }

  function commit() {
    dialogRef.current?.close();
    setError(null);
    setSuccess(false);
    startTransition(async () => {
      try {
        const res = await saveBusinessHoursAction({
          businessHours: hours as unknown as Record<string, unknown>,
        });
        if (!res.ok) {
          setError(res.error);
          return;
        }
        setSuccess(true);
        router.refresh();
      } catch {
        setError("Failed to save business hours. Please reload and try again.");
      }
    });
  }

  return (
    <>
      <form onSubmit={openConfirm} className="space-y-6">
        <div className="grid gap-6 lg:grid-cols-2">
        {Object.entries(hours).map(([loc]) => (
          <section key={loc} className="rounded-2xl border border-[#0B3048]/15 bg-[#FAFBFD] p-4">
            <p className="eyebrow">{loc.toUpperCase()}</p>
            <div className="mt-3 space-y-2.5">
              {DAYS.map((day) => (
                <div
                  key={day}
                  className="grid grid-cols-1 items-center gap-2 rounded-xl border border-[#0B3048]/10 bg-white px-3 py-1.5 sm:grid-cols-[88px_1fr_1fr]"
                >
                  <span className="text-xs font-semibold text-ink">{DAY_LABEL[day]}</span>
                  <TimePicker
                    id={`${loc}-${day}-open`}
                    ariaLabel={`${loc} ${DAY_LABEL[day]} opening time`}
                    value={hours[loc]?.[day]?.[0] ?? "07:00"}
                    onChange={(v) => updateDay(loc, day, 0, v)}
                  />
                  <TimePicker
                    id={`${loc}-${day}-close`}
                    ariaLabel={`${loc} ${DAY_LABEL[day]} closing time`}
                    value={hours[loc]?.[day]?.[1] ?? "21:00"}
                    onChange={(v) => updateDay(loc, day, 1, v)}
                  />
                </div>
              ))}
            </div>
          </section>
        ))}
        </div>

        {error && (
          <p className="rounded-xl border border-rose-400 bg-rose-50 px-3.5 py-1.5 text-xs font-medium text-rose-950">
            {error}
          </p>
        )}
        {success && (
          <p className="rounded-xl border border-emerald-400 bg-emerald-50 px-3.5 py-1.5 text-xs font-medium text-emerald-950">
            Saved. Changes are live.
          </p>
        )}

        <div className="flex items-center justify-between gap-4 border-t border-[#0B3048]/15 pt-4">
          <p className="text-xs text-stone">
            {isDirty ? `${changes.length} time slot change${changes.length === 1 ? "" : "s"} pending` : ""}
          </p>
          <button
            type="submit"
            disabled={pending || !isDirty}
            className="rounded-xl bg-[#B9F12F] px-5 py-1.5 text-xs font-extrabold text-[#0B3048] shadow-[0_6px_18px_-4px_rgba(185,241,47,0.55)] hover:bg-[#C7F64B] transition-colors hover:bg-[#0B3048]-dark disabled:cursor-not-allowed disabled:opacity-40"
          >
            {pending ? "Saving..." : "Save changes"}
          </button>
        </div>
      </form>

      <dialog
        ref={dialogRef}
        className="m-auto w-full max-w-lg rounded-2xl border border-[#0B3048]/15 bg-white p-6 shadow-xl backdrop:bg-ink/50"
      >
        <p className="eyebrow text-[#0B3048]">CONFIRM CHANGES</p>
        <h2 className="mt-1 font-display text-lg font-semibold text-ink">
          Save business hours ({changes.length})?
        </h2>
        <ul className="mt-3 max-h-60 divide-y divide-fog/70 overflow-y-auto rounded-xl border border-[#0B3048]/15 bg-[#FAFBFD] px-3 text-xs">
          {changes.map((c) => (
            <li key={c.label} className="flex items-center justify-between gap-2 py-2">
              <span className="font-medium text-ink">{c.label}</span>
              <span className="price-mono text-stone">
                {c.before} &rarr; <strong className="text-ink">{c.after}</strong>
              </span>
            </li>
          ))}
        </ul>
        <div className="mt-6 flex justify-end gap-3">
          <button
            type="button"
            onClick={() => dialogRef.current?.close()}
            className="rounded-xl border border-[#0B3048]/15 bg-white px-4 py-2 text-xs font-semibold text-ink hover:bg-white"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={commit}
            disabled={pending}
            className="rounded-xl bg-[#B9F12F] px-5 py-2 text-xs font-extrabold text-[#0B3048] shadow-[0_6px_18px_-4px_rgba(185,241,47,0.55)] hover:bg-[#C7F64B] hover:bg-[#0B3048]-dark disabled:opacity-60"
          >
            {pending ? "Saving..." : "Yes, apply changes"}
          </button>
        </div>
      </dialog>
    </>
  );
}
