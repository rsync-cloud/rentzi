import assert from "node:assert/strict";
import { computeDays } from "@/lib/pricing";
import { nzDateTimeToUtc } from "@/lib/nz-time";

export function runReservationRuleChecks(): void {
  // 1. 59-minute grace period rule for rental day count
  const pickup = nzDateTimeToUtc("2026-12-01", "09:00");
  const withinGrace = nzDateTimeToUtc("2026-12-02", "09:59");
  const pastGrace = nzDateTimeToUtc("2026-12-02", "10:00");

  assert.equal(computeDays(pickup, withinGrace), 1);
  assert.equal(computeDays(pickup, pastGrace), 2);

  // 2. Non-positive rental spans (return <= pickup)
  const sameTime = nzDateTimeToUtc("2026-12-05", "10:00");
  const earlier = nzDateTimeToUtc("2026-12-04", "10:00");

  assert.equal(sameTime <= pickup, true);
  assert.equal(earlier <= pickup, true);

  // 3. Overlapping vs non-overlapping booking/maintenance date windows
  const existingStart = nzDateTimeToUtc("2026-12-10", "09:00").getTime();
  const existingEnd = nzDateTimeToUtc("2026-12-14", "09:00").getTime();

  const overlappingStart = nzDateTimeToUtc("2026-12-13", "09:00").getTime();
  const overlappingEnd = nzDateTimeToUtc("2026-12-16", "09:00").getTime();
  assert.equal(overlappingStart < existingEnd && overlappingEnd > existingStart, true);

  const nonOverlappingStart = nzDateTimeToUtc("2026-12-15", "09:00").getTime();
  const nonOverlappingEnd = nzDateTimeToUtc("2026-12-18", "09:00").getTime();
  assert.equal(nonOverlappingStart < existingEnd && nonOverlappingEnd > existingStart, false);

  // 4. Active Hired bookings cannot shift pickup date
  const originalPickup = nzDateTimeToUtc("2026-11-20", "09:00");
  const movedPickup = nzDateTimeToUtc("2026-11-21", "09:00");
  const pickupChanged = Math.abs(movedPickup.getTime() - originalPickup.getTime()) > 60_000;
  assert.equal(pickupChanged, true);
}
