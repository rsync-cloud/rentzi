// Single source of truth for idle auto-logout across Admin, Staff, and Customer portals.
// Change INACTIVITY_TIMEOUT_MINUTES here to adjust the idle logout timer everywhere.
export const INACTIVITY_TIMEOUT_MINUTES = 10;
export const INACTIVITY_TIMEOUT_MS = INACTIVITY_TIMEOUT_MINUTES * 60_000;
export const INACTIVITY_WARNING_MS = 60_000;
