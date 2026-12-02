"use client";

import { useState } from "react";
import Link from "next/link";
import { CustomDropdown, type DropdownOption } from "@/components/customer/custom-dropdown";
import { DatePicker } from "@/components/customer/date-picker";

export function AuditLogFilters({
  entityOptions,
  userOptions,
  initialEntity = "",
  initialAction = "",
  initialUserId = "",
  initialFrom = "",
  initialTo = "",
  fromMax,
  todayIso,
}: {
  entityOptions: readonly DropdownOption[];
  userOptions: readonly DropdownOption[];
  initialEntity?: string;
  initialAction?: string;
  initialUserId?: string;
  initialFrom?: string;
  initialTo?: string;
  fromMax: string;
  todayIso: string;
}) {
  const [entity, setEntity] = useState(initialEntity);
  const [userId, setUserId] = useState(initialUserId);
  const [fromDate, setFromDate] = useState(initialFrom);
  const [toDate, setToDate] = useState(initialTo);

  return (
    <form
      method="GET"
      className="space-y-4 rounded-2xl border border-fog bg-white p-4 shadow-xs sm:p-5"
    >
      <div className="grid gap-3 sm:grid-cols-3">
        <div>
          <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wide text-stone">
            Entity
          </label>
          <CustomDropdown
            name="entity"
            ariaLabel="Filter by entity"
            value={entity}
            onChange={setEntity}
            options={entityOptions}
            placeholder="All entities"
          />
        </div>

        <div>
          <label
            htmlFor="audit-action"
            className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wide text-stone"
          >
            Action
          </label>
          <input
            id="audit-action"
            name="action"
            defaultValue={initialAction}
            placeholder="Action contains... (e.g. vehicle)"
            className="min-h-[42px] w-full rounded-xl border border-fog bg-bone/70 px-3.5 py-2.5 text-sm text-ink transition-colors focus:bg-white focus:border-rust focus:outline-none focus:ring-2 focus:ring-rust/25"
          />
        </div>

        <div>
          <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wide text-stone">
            Staff user
          </label>
          <CustomDropdown
            name="userId"
            ariaLabel="Filter by staff user"
            value={userId}
            onChange={setUserId}
            options={userOptions}
            placeholder="All users"
          />
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-[1fr_1fr_auto_auto] sm:items-end">
        <div>
          <label
            htmlFor="audit-from"
            className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wide text-stone"
          >
            From (NZ)
          </label>
          <input type="hidden" name="from" value={fromDate} />
          <DatePicker
            id="audit-from"
            ariaLabel="From date (NZ)"
            value={fromDate}
            onChange={(nextFrom) => {
              setFromDate(nextFrom);
              if (toDate && nextFrom && toDate < nextFrom) {
                setToDate(nextFrom);
              }
            }}
            max={fromMax}
            mode="dob"
            align="left"
          />
        </div>

        <div>
          <label
            htmlFor="audit-to"
            className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wide text-stone"
          >
            To (NZ)
          </label>
          <input type="hidden" name="to" value={toDate} />
          <DatePicker
            id="audit-to"
            ariaLabel="To date (NZ)"
            value={toDate}
            onChange={setToDate}
            min={fromDate || undefined}
            max={todayIso}
            rangeStartIso={fromDate || undefined}
            mode="dob"
            align="left"
          />
        </div>

        <button
          type="submit"
          className="min-h-[42px] rounded-full bg-bush px-5 py-2 text-sm font-semibold text-bone transition-colors hover:bg-bush/90"
        >
          Apply filters
        </button>

        <Link
          href="/admin/audit-log"
          className="inline-flex min-h-[42px] items-center justify-center rounded-full border border-fog bg-bone px-4 py-2 text-sm font-semibold text-ink transition-colors hover:bg-white"
        >
          Reset
        </Link>
      </div>
    </form>
  );
}
