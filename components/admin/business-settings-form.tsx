"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { saveBusinessHoursAction } from "@/app/(admin)/admin/(shell)/settings/actions";

const DAYS = ["mon","tue","wed","thu","fri","sat","sun"] as const;
const DAY_LABEL: Record<typeof DAYS[number], string> = {
  mon: "Monday", tue: "Tuesday", wed: "Wednesday", thu: "Thursday",
  fri: "Friday", sat: "Saturday", sun: "Sunday",
};

type Hours = Record<string, Record<typeof DAYS[number], [string, string]>>;

export function BusinessHoursForm({
  initialHours,
}: {
  initialHours: Record<string, unknown>;
}) {
  const router = useRouter();
  const [hours, setHours] = useState<Hours>(initialHours as unknown as Hours);
  const [error, setError] = useState<string | null>(null);
  const [isDirty, setIsDirty] = useState(false);
  const [success, setSuccess] = useState(false);
  const [pending, startTransition] = useTransition();
  const dialogRef = useRef<HTMLDialogElement>(null);

  function updateDay(loc: string, day: typeof DAYS[number], idx: 0 | 1, val: string) {
    setIsDirty(true);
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
    setError(null);
    dialogRef.current?.showModal();
  }

  function commit() {
    dialogRef.current?.close();
    setError(null);
    setSuccess(false);
    startTransition(async () => {
      const res = await saveBusinessHoursAction({
        businessHours: hours as unknown as Record<string, unknown>,
      });
      if (!res.ok) { setError(res.error); return; }
      setSuccess(true);
      setIsDirty(false);
      router.refresh();
    });
  }

  return (
    <>
      <form onSubmit={openConfirm} className="space-y-6">
        {Object.entries(hours).map(([loc]) => (
          <section key={loc} className="rounded-sm border border-fog bg-white p-6">
            <p className="eyebrow">{loc.toUpperCase()}</p>
            <div className="mt-3 grid gap-2">
              {DAYS.map((day) => (
                <div key={day} className="grid grid-cols-[100px_1fr_1fr] items-center gap-2">
                  <span className="text-xs text-stone">{DAY_LABEL[day]}</span>
                  <input type="time" value={hours[loc]?.[day]?.[0] ?? "07:00"} onChange={(e) => updateDay(loc, day, 0, e.target.value)} className="rounded-sm border border-fog bg-bone px-2 py-1 text-sm" />
                  <input type="time" value={hours[loc]?.[day]?.[1] ?? "21:00"} onChange={(e) => updateDay(loc, day, 1, e.target.value)} className="rounded-sm border border-fog bg-bone px-2 py-1 text-sm" />
                </div>
              ))}
            </div>
          </section>
        ))}

        {error && <p className="rounded-sm border border-error/40 bg-error/10 px-3 py-2 text-xs text-error">{error}</p>}
        {success && <p className="rounded-sm border border-success/40 bg-success/10 px-3 py-2 text-xs text-success">Saved. Changes are live.</p>}

        <button
          type="submit"
          disabled={pending || !isDirty}
          title={!isDirty ? "No changes to save" : undefined}
          className="rounded-sm bg-rust px-5 py-2.5 text-sm font-medium text-white hover:bg-rust-dark disabled:cursor-not-allowed disabled:opacity-40"
        >
          {pending ? "Saving…" : "Save"}
        </button>
      </form>

      <dialog ref={dialogRef} className="m-auto w-full max-w-md rounded-sm border border-fog bg-white p-6 shadow-xl backdrop:bg-ink/50">
        <h2 className="text-lg text-ink">Confirm change</h2>
        <p className="mt-2 text-sm text-stone">
          Business hours will apply to all new bookings. Changes are logged and effective immediately.
        </p>
        <div className="mt-6 flex justify-end gap-3">
          <button onClick={() => dialogRef.current?.close()} className="rounded-sm border border-ink px-4 py-2 text-sm font-medium text-ink hover:bg-ink hover:text-bone">
            Cancel
          </button>
          <button onClick={commit} disabled={pending} className="rounded-sm bg-rust px-4 py-2 text-sm font-medium text-white hover:bg-rust-dark disabled:opacity-60">
            {pending ? "Saving…" : "Yes, save"}
          </button>
        </div>
      </dialog>
    </>
  );
}
