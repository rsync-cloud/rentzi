"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { DatePicker } from "@/components/customer/date-picker";
import { updateBookingDrivers } from "@/app/(admin)/admin/(shell)/bookings/super-admin-actions";

const LOCKED_STATUSES = new Set(["Returned", "Closed", "Cancelled"]);
const todayIso = () => new Date().toISOString().slice(0, 10);
const BTN = "inline-flex !h-7 !min-h-7 items-center justify-center whitespace-nowrap !rounded-lg bg-[#0B3048] !px-3 !py-0 text-xs font-semibold leading-none text-[#B9F12F] transition-colors hover:bg-[#0E5468] disabled:opacity-60";

export type DriverFormEntry = {
  fullName: string;
  email: string;
  phone: string;
  address: string;
  dateOfBirth: string;
  licenceNumber: string;
  licenceCountry: string;
  licenceExpiry: string;
};

const EMPTY_DRIVER: DriverFormEntry = {
  fullName: "",
  email: "",
  phone: "",
  address: "",
  dateOfBirth: "",
  licenceNumber: "",
  licenceCountry: "New Zealand",
  licenceExpiry: "",
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function normalizeDriver(d?: Partial<DriverFormEntry> | null): DriverFormEntry {
  return {
    fullName: (d?.fullName ?? "").trim(),
    email: (d?.email ?? "").trim(),
    phone: (d?.phone ?? "").trim(),
    address: (d?.address ?? "").trim(),
    dateOfBirth: (d?.dateOfBirth ?? "").trim(),
    licenceNumber: (d?.licenceNumber ?? "").trim(),
    licenceCountry: (d?.licenceCountry ?? "New Zealand").trim() || "New Zealand",
    licenceExpiry: (d?.licenceExpiry ?? "").trim(),
  };
}

function validateDriver(label: string, d: DriverFormEntry, requireAll: boolean): string[] {
  const issues: string[] = [];
  const today = new Date().toISOString().slice(0, 10);
  if (requireAll && !d.fullName.trim()) {
    issues.push(`${label}: Full name is required.`);
  }
  if (requireAll && !d.email.trim()) {
    issues.push(`${label}: Email is required.`);
  } else if (d.email.trim() && !EMAIL_RE.test(d.email.trim())) {
    issues.push(`${label}: Enter a valid email address.`);
  }
  if (d.dateOfBirth && d.dateOfBirth >= today) {
    issues.push(`${label}: Date of birth must be in the past.`);
  }
  if (d.licenceExpiry && d.licenceExpiry < today) {
    issues.push(`${label}: Licence expiry date has passed.`);
  }
  return issues;
}

const FIELD_LABELS: { key: keyof DriverFormEntry; label: string }[] = [
  { key: "fullName", label: "Full name" },
  { key: "email", label: "Email" },
  { key: "phone", label: "Phone" },
  { key: "address", label: "Address" },
  { key: "dateOfBirth", label: "Date of birth" },
  { key: "licenceNumber", label: "Licence number" },
  { key: "licenceCountry", label: "Issuing country" },
  { key: "licenceExpiry", label: "Licence expiry" },
];

export function DriverInspectorButton({
  role,
  status,
  bookingId,
  updatedAtIso,
  initialPrimaryDriver,
  initialAdditionalDrivers,
  label = "Update Drivers",
}: {
  role: "super_admin" | "manager" | "staff" | "read_only";
  status: string;
  bookingId: string;
  updatedAtIso: string;
  initialPrimaryDriver: DriverFormEntry;
  initialAdditionalDrivers: DriverFormEntry[];
  label?: string;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const baselinePrimary = useMemo(() => normalizeDriver(initialPrimaryDriver), [initialPrimaryDriver]);
  const baselineExtras = useMemo(
    () => initialAdditionalDrivers.map((d) => normalizeDriver(d)),
    [initialAdditionalDrivers],
  );

  const [primaryDriver, setPrimaryDriver] = useState<DriverFormEntry>(baselinePrimary);
  const [primaryUnlocked, setPrimaryUnlocked] = useState(false);

  const [drivers, setDrivers] = useState<DriverFormEntry[]>(baselineExtras);
  const [unlockedExtras, setUnlockedExtras] = useState<boolean[]>(() => baselineExtras.map(() => false));

  useEffect(() => {
    if (!open) {
      setPrimaryDriver(baselinePrimary);
      setPrimaryUnlocked(false);
      setDrivers(baselineExtras);
      setUnlockedExtras(baselineExtras.map(() => false));
      setConfirmOpen(false);
    }
  }, [open, baselinePrimary, baselineExtras]);

  const isDirty = useMemo(() => {
    const cleanExtras = drivers.filter((d) => d.fullName.trim().length > 0);
    return (
      JSON.stringify(normalizeDriver(primaryDriver)) !== JSON.stringify(baselinePrimary) ||
      JSON.stringify(cleanExtras.map(normalizeDriver)) !== JSON.stringify(baselineExtras)
    );
  }, [primaryDriver, drivers, baselinePrimary, baselineExtras]);

  const validationErrors = useMemo(() => {
    const errs: string[] = [];
    const primaryHasAny = Object.values(primaryDriver).some((v) => v.trim().length > 0);
    if (primaryHasAny || baselinePrimary.fullName) {
      errs.push(...validateDriver("Primary driver", primaryDriver, Boolean(baselinePrimary.fullName || primaryHasAny)));
    }
    drivers.forEach((d, idx) => {
      const hasAny = Object.values(d).some((v) => v.trim().length > 0);
      if (hasAny || idx < baselineExtras.length) {
        errs.push(...validateDriver(`Additional driver #${idx + 1}`, d, hasAny || idx < baselineExtras.length));
      }
    });
    return errs;
  }, [primaryDriver, drivers, baselinePrimary.fullName, baselineExtras.length]);

  const changeSummary = useMemo(() => {
    const changes: { section: string; field: string; before: string; after: string }[] = [];
    const normPrimary = normalizeDriver(primaryDriver);
    for (const { key, label: fieldLabel } of FIELD_LABELS) {
      if (baselinePrimary[key] !== normPrimary[key]) {
        changes.push({
          section: "Primary driver",
          field: fieldLabel,
          before: baselinePrimary[key] || "—",
          after: normPrimary[key] || "—",
        });
      }
    }

    const cleanExtras = drivers.filter((d) => d.fullName.trim().length > 0).map(normalizeDriver);
    const maxLen = Math.max(baselineExtras.length, cleanExtras.length);
    for (let i = 0; i < maxLen; i++) {
      const prev = baselineExtras[i];
      const next = cleanExtras[i];
      if (!prev && next) {
        changes.push({
          section: `Additional driver #${i + 1}`,
          field: "Added",
          before: "—",
          after: next.fullName,
        });
        continue;
      }
      if (prev && !next) {
        changes.push({
          section: `Additional driver #${i + 1}`,
          field: "Removed",
          before: prev.fullName || "—",
          after: "—",
        });
        continue;
      }
      if (prev && next) {
        for (const { key, label: fieldLabel } of FIELD_LABELS) {
          if (prev[key] !== next[key]) {
            changes.push({
              section: `Additional driver #${i + 1}`,
              field: fieldLabel,
              before: prev[key] || "—",
              after: next[key] || "—",
            });
          }
        }
      }
    }
    return changes;
  }, [primaryDriver, drivers, baselinePrimary, baselineExtras]);

  if (role !== "super_admin" || LOCKED_STATUSES.has(status)) return null;

  function updatePrimaryField(field: keyof DriverFormEntry, value: string) {
    setPrimaryDriver((prev) => ({ ...prev, [field]: value }));
  }

  function updateExtraField(idx: number, field: keyof DriverFormEntry, value: string) {
    setDrivers((prev) => prev.map((d, i) => (i === idx ? { ...d, [field]: value } : d)));
  }

  function addDriver() {
    setDrivers((prev) => [...prev, { ...EMPTY_DRIVER }]);
    setUnlockedExtras((prev) => [...prev, true]);
  }

  function removeDriver(idx: number) {
    setDrivers((prev) => prev.filter((_, i) => i !== idx));
    setUnlockedExtras((prev) => prev.filter((_, i) => i !== idx));
  }

  function toggleExtraLock(idx: number) {
    setUnlockedExtras((prev) => prev.map((v, i) => (i === idx ? !v : v)));
  }

  function handleConfirmSave() {
    setConfirmOpen(false);
    setError(null);
    const cleanedExtras = drivers.map(normalizeDriver).filter((d) => d.fullName.length > 0);
    const cleanedPrimary = normalizeDriver(primaryDriver);

    startTransition(async () => {
      const res = await updateBookingDrivers({
        bookingId,
        expectedUpdatedAtIso: updatedAtIso,
        primaryDriver: cleanedPrimary,
        additionalDrivers: cleanedExtras,
      });
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setOpen(false);
      router.refresh();
    });
  }

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setError(null);
          setPrimaryDriver(baselinePrimary);
          setPrimaryUnlocked(false);
          setDrivers(baselineExtras);
          setUnlockedExtras(baselineExtras.map(() => false));
          setOpen(true);
        }}
        className={BTN}
      >
        {label}
      </button>

      {open && (
        <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/45 backdrop-blur-[1px]">
          <div className="flex h-full w-full max-w-lg flex-col border-l border-slate-200 bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <div>
                <p className="eyebrow text-[#0B3048]">DRIVER INSPECTOR</p>
                <h3 className="font-display text-lg font-bold text-ink">Primary &amp; additional drivers</h3>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-stone hover:text-ink"
              >
                Close
              </button>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto p-5 text-sm">
              {error && (
                <p role="alert" className="rounded-xl border border-rose-300 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-950">
                  {error}
                </p>
              )}

              {validationErrors.length > 0 && (
                <div role="alert" className="space-y-1 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-950">
                  <p className="font-semibold">Please fix before saving:</p>
                  <ul className="list-disc pl-4">
                    {validationErrors.map((msg) => (
                      <li key={msg}>{msg}</li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Primary Driver — locked until Edit is clicked */}
              <div className="space-y-3 rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-semibold uppercase tracking-wide text-[#0B3048]">Primary driver</p>
                  <button
                    type="button"
                    onClick={() => setPrimaryUnlocked((v) => !v)}
                    className="inline-flex !h-7 !min-h-7 items-center justify-center whitespace-nowrap !rounded-lg border border-[#0B3048]/20 bg-[#0B3048] !px-3 !py-0 text-xs font-semibold leading-none text-[#B9F12F] transition-colors hover:bg-[#0E5468]"
                  >
                    {primaryUnlocked ? "Lock" : "Edit"}
                  </button>
                </div>
                <div className="grid gap-3 text-xs sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <label className="mb-1 block font-medium text-stone">Full name *</label>
                    <input
                      type="text"
                      disabled={!primaryUnlocked}
                      value={primaryDriver.fullName}
                      onChange={(e) => updatePrimaryField("fullName", e.target.value)}
                      className="h-10 w-full rounded-xl border border-fog bg-white px-3 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-500"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-medium text-stone">Email *</label>
                    <input
                      type="email"
                      disabled={!primaryUnlocked}
                      value={primaryDriver.email}
                      onChange={(e) => updatePrimaryField("email", e.target.value)}
                      className="h-10 w-full rounded-xl border border-fog bg-white px-3 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-500"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-medium text-stone">Phone</label>
                    <input
                      type="tel"
                      disabled={!primaryUnlocked}
                      value={primaryDriver.phone}
                      onChange={(e) => updatePrimaryField("phone", e.target.value)}
                      className="h-10 w-full rounded-xl border border-fog bg-white px-3 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-500"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="mb-1 block font-medium text-stone">Address</label>
                    <input
                      type="text"
                      disabled={!primaryUnlocked}
                      value={primaryDriver.address}
                      onChange={(e) => updatePrimaryField("address", e.target.value)}
                      className="h-10 w-full rounded-xl border border-fog bg-white px-3 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-500"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-medium text-stone">Date of birth</label>
                    <div className={primaryUnlocked ? "min-w-0 [&_>_button]:!h-9 [&_>_button]:!min-h-9 [&_>_button]:!py-0 [&_>_button]:!leading-none [&_button]:!h-9 [&_button]:!min-h-9" : "pointer-events-none opacity-60"}>
                      <DatePicker
                        id={`primary-dob-${bookingId}`}
                        ariaLabel="Primary driver date of birth"
                        quickMonthYear
                        value={primaryDriver.dateOfBirth}
                        onChange={(val) => updatePrimaryField("dateOfBirth", val)}
                      />
                    </div>
                  </div>
                  <div>
                    <label className="mb-1 block font-medium text-stone">Licence expiry</label>
                    <div className={primaryUnlocked ? "min-w-0 [&_>_button]:!h-9 [&_>_button]:!min-h-9 [&_>_button]:!py-0 [&_>_button]:!leading-none [&_button]:!h-9 [&_button]:!min-h-9" : "pointer-events-none opacity-60"}>
                      <DatePicker
                        id={`primary-licence-expiry-${bookingId}`}
                        ariaLabel="Primary driver licence expiry"
                        quickMonthYear
                        align="right"
                        min={todayIso()}
                        value={primaryDriver.licenceExpiry}
                        onChange={(val) => updatePrimaryField("licenceExpiry", val)}
                      />
                    </div>
                  </div>
                  <div>
                    <label className="mb-1 block font-medium text-stone">Licence number</label>
                    <input
                      type="text"
                      disabled={!primaryUnlocked}
                      value={primaryDriver.licenceNumber}
                      onChange={(e) => updatePrimaryField("licenceNumber", e.target.value)}
                      className="h-10 w-full rounded-xl border border-fog bg-white px-3 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-500"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-medium text-stone">Issuing country</label>
                    <input
                      type="text"
                      disabled={!primaryUnlocked}
                      value={primaryDriver.licenceCountry}
                      onChange={(e) => updatePrimaryField("licenceCountry", e.target.value)}
                      className="h-10 w-full rounded-xl border border-fog bg-white px-3 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-500"
                    />
                  </div>
                </div>
              </div>

              {/* Additional Drivers — existing ones locked until Edit is clicked */}
              {drivers.map((d, idx) => {
                const isUnlocked = unlockedExtras[idx] ?? false;
                return (
                  <div key={idx} className="space-y-3 rounded-2xl border border-slate-200 p-4">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-semibold uppercase tracking-wide text-[#0B3048]">
                        Additional driver #{idx + 1}
                      </p>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => toggleExtraLock(idx)}
                          className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-[#0B3048] hover:bg-slate-50"
                        >
                          {isUnlocked ? "Lock" : "Edit"}
                        </button>
                        <button
                          type="button"
                          onClick={() => removeDriver(idx)}
                          className="rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                    <div className="grid gap-3 text-xs sm:grid-cols-2">
                      <div className="sm:col-span-2">
                        <label className="mb-1 block font-medium text-stone">Full name *</label>
                        <input
                          type="text"
                          disabled={!isUnlocked}
                          value={d.fullName}
                          onChange={(e) => updateExtraField(idx, "fullName", e.target.value)}
                          className="h-10 w-full rounded-xl border border-fog bg-white px-3 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-500"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block font-medium text-stone">Email *</label>
                        <input
                          type="email"
                          disabled={!isUnlocked}
                          value={d.email}
                          onChange={(e) => updateExtraField(idx, "email", e.target.value)}
                          className="h-10 w-full rounded-xl border border-fog bg-white px-3 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-500"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block font-medium text-stone">Phone</label>
                        <input
                          type="tel"
                          disabled={!isUnlocked}
                          value={d.phone}
                          onChange={(e) => updateExtraField(idx, "phone", e.target.value)}
                          className="h-10 w-full rounded-xl border border-fog bg-white px-3 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-500"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label className="mb-1 block font-medium text-stone">Address</label>
                        <input
                          type="text"
                          disabled={!isUnlocked}
                          value={d.address}
                          onChange={(e) => updateExtraField(idx, "address", e.target.value)}
                          className="h-10 w-full rounded-xl border border-fog bg-white px-3 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-500"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block font-medium text-stone">Date of birth</label>
                        <div className={isUnlocked ? "min-w-0 [&_>_button]:!h-9 [&_>_button]:!min-h-9 [&_>_button]:!py-0 [&_>_button]:!leading-none [&_button]:!h-9 [&_button]:!min-h-9" : "pointer-events-none opacity-60"}>
                          <DatePicker
                            id={`extra-dob-${bookingId}-${idx}`}
                            ariaLabel={`Additional driver ${idx + 1} date of birth`}
                            quickMonthYear
                                value={d.dateOfBirth}
                            onChange={(val) => updateExtraField(idx, "dateOfBirth", val)}
                          />
                        </div>
                      </div>
                      <div>
                        <label className="mb-1 block font-medium text-stone">Licence expiry</label>
                        <div className={isUnlocked ? "min-w-0 [&_>_button]:!h-9 [&_>_button]:!min-h-9 [&_>_button]:!py-0 [&_>_button]:!leading-none [&_button]:!h-9 [&_button]:!min-h-9" : "pointer-events-none opacity-60"}>
                          <DatePicker
                            id={`extra-licence-expiry-${bookingId}-${idx}`}
                            ariaLabel={`Additional driver ${idx + 1} licence expiry`}
                            quickMonthYear
                            align="right"
                            min={todayIso()}
                            value={d.licenceExpiry}
                            onChange={(val) => updateExtraField(idx, "licenceExpiry", val)}
                          />
                        </div>
                      </div>
                      <div>
                        <label className="mb-1 block font-medium text-stone">Licence number</label>
                        <input
                          type="text"
                          disabled={!isUnlocked}
                          value={d.licenceNumber}
                          onChange={(e) => updateExtraField(idx, "licenceNumber", e.target.value)}
                          className="h-10 w-full rounded-xl border border-fog bg-white px-3 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-500"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block font-medium text-stone">Issuing country</label>
                        <input
                          type="text"
                          disabled={!isUnlocked}
                          value={d.licenceCountry}
                          onChange={(e) => updateExtraField(idx, "licenceCountry", e.target.value)}
                          className="h-10 w-full rounded-xl border border-fog bg-white px-3 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-500"
                        />
                      </div>
                    </div>
                  </div>
                );
              })}

              {/* Prominent elevated Add Another Driver button */}
              <button
                type="button"
                onClick={addDriver}
                className="flex w-full items-center justify-center gap-2 rounded-2xl border-2 border-[#0B3048] bg-[#0B3048]/5 px-4 py-3 text-sm font-bold text-[#0B3048] shadow-sm transition hover:bg-[#0B3048]/10 active:translate-y-px"
              >
                <span className="text-base leading-none">+</span>
                <span>Add another driver</span>
              </button>
            </div>

            <div className="flex justify-end gap-2 border-t border-slate-200 px-5 py-4">
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-lg border border-fog px-3 py-1.5 text-xs font-semibold text-ink"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={pending || !isDirty || validationErrors.length > 0}
                onClick={() => setConfirmOpen(true)}
                className={`${BTN} !h-10 !min-h-10 !py-2.5`}
              >
                Save drivers
              </button>
            </div>
          </div>
        </div>
      )}

      {confirmOpen && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-lg space-y-4 rounded-2xl bg-white p-5 shadow-xl">
            <h3 className="font-display text-lg font-bold text-ink">Confirm Driver Changes</h3>
            <div className="max-h-72 space-y-2 overflow-y-auto text-xs">
              {changeSummary.length === 0 ? (
                <p className="text-stone">No field changes detected.</p>
              ) : (
                changeSummary.map((item, idx) => (
                  <div key={idx} className="flex items-start justify-between gap-3 rounded-lg bg-slate-50 px-3 py-2">
                    <div>
                      <p className="font-semibold text-[#0B3048]">{item.section}</p>
                      <p className="text-stone">{item.field}</p>
                    </div>
                    <p className="price-mono text-right font-semibold text-ink">
                      {item.before} &rarr; {item.after}
                    </p>
                  </div>
                ))
              )}
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmOpen(false)}
                className="rounded-lg border border-fog px-3 py-1.5 text-xs font-semibold text-ink"
              >
                Cancel
              </button>
              <button type="button" disabled={pending} onClick={handleConfirmSave} className={BTN}>
                {pending ? "Saving…" : "Confirm & save"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
