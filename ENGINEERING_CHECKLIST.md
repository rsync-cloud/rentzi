# Rentzi Production-Safe Engineering Checklist

Rentzi is a **live production site**. No hit-and-trial patches, no guessed props, and no blind deploys to Cloudflare.
No security risks, DDOS protection, proerp relaible, well architected, secure code only. 

## 1. Inspect First (Read-Only)
Before modifying any file:
- Run read-only commands (`grep -n -C`, `nl -ba`, or `cat`) to inspect the **exact lines, props, parent layout/grid, CSS wrappers, and existing validation rules**.
- Check every call site of any shared component being edited.
- Confirm what already works and must not be disturbed.

## 2. Verify Requirements & Edge Cases
Before writing code, explicitly check:
- **Domain rules & bounds:** Confirm every field's exact rule (e.g., `min={todayNz}` for future-only compliance/expiry dates vs. `max={todayNz}` for past/today-only acquisition dates; required vs. optional).
- **Positive & negative scenarios:** Valid inputs, empty/partial states, out-of-range dates, leap years (`29 Feb`), month-end clamping (`31` → `28`/`30`), and server-side error mapping.
- **UI/CSS & layout constraints:**
  - `min-w-0` on grid/flex children so fields never overflow adjacent columns.
  - `overflow-visible` on any wrapper containing popovers or calendars.
  - No broad descendant selectors (like `[&_button]`) that leak into nested popover headers or day buttons.
  - Viewport-safe popover alignment (`align="right"` for right-column fields).
  - Consistent trigger heights (`h-10`) across desktop and mobile.

## 3. Minimal, Exact Patch
- Prefer targeted, exact replacements over broad regexes.
- Never silently remove existing client-side or server-side validation checks.
- After patching, print back the changed lines (`git diff` or `grep -n -C`) along with copy to clipboard so I can paste for you to confirm and visually verify every prop and bound.

## 4. Local Verification Gate (Before Any Deploy)
Do **not** deploy or push until every check passes locally:
1. Run `npx tsc --noEmit` (zero errors).
2. Test on `npm run dev`:
   - Every positive and negative scenario listed in Step 2.
   - Desktop and narrow/mobile viewport layout.
   - Keyboard focus, tabbing, and popover open/close behavior.
3. Only after local sign-off, run:
   ```bash
   npx prisma generate && npx tsc --noEmit && npx opennextjs-cloudflare build && npx opennextjs-cloudflare deploy
