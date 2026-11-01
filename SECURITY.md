# Security Notes

## CSRF protection

Last audited: 2026-11-01

All state-changing operations are protected:

- **Server Actions** (all `.ts` files under `actions.ts`): protected by Next.js 15's built-in origin check + encrypted action IDs. The stability of this protection depends on `NEXT_SERVER_ACTIONS_ENCRYPTION_KEY` being set and consistent across deploys.
- **`/api/webhooks/stripe`**: protected by Stripe signature verification using `STRIPE_WEBHOOK_SECRET`.
- **`/api/cron/*`**: protected by `Authorization: Bearer <CRON_SECRET>` header.
- **All other `/api/*` routes**: read-only GET endpoints, no side effects. Session-gated where appropriate.

Classic CSRF tokens are not used because Server Actions provide stronger implicit protection. Adding redundant tokens would provide no additional security benefit and would break Next.js App Router's streaming behavior.

## Rate limiting

Last audited: 2026-11-01

- Customer forms (`/inquire`, `/quote`, `/contact`): 5/hr/IP (in-memory)
- Admin login: 5 per 15 min per IP (in-memory)
- **Pending:** Upstash Redis for cross-instance rate limiting (Phase 10, Session 3)

In-memory rate limiting is not reliable across Vercel serverless instances. All rate limits will migrate to Upstash Redis.

## Secrets handling

- `.env.local` and `.env.*` never committed (gitignored)
- `NEXT_SERVER_ACTIONS_ENCRYPTION_KEY`: generated once, stable across deploys
- `SUPABASE_SERVICE_ROLE_KEY`: server-only, never exposed to client
- `STRIPE_SECRET_KEY`: server-only
- `SENTRY_AUTH_TOKEN`: used only in CI, never in runtime
