# Staging Deployment Notes

This is the staging deployment for FernDrive team testing. Several
configuration choices were made for staging that MUST be reverted before
production launch.

## Current staging setup

- **Host:** Vercel Hobby (`ferndrive.vercel.app`)
- **Database:** Shared with dev — the existing Supabase project
- **Crons:** Vercel crons DISABLED (Hobby rejects sub-daily schedules).
  QStash handles all six cron endpoints with Bearer auth.
- **Admin access:** Blocked on apex domain (`.vercel.app`) until
  STAGING_MODE middleware patch ships and `STAGING_MODE=true` is set in
  Vercel env vars.
- **Email:** `onboarding@resend.dev` sandbox — only delivers to the
  Resend account owner's inbox.
- **Payments:** Stripe test mode (test cards).
- **Domain:** No domain registered yet. Client to purchase `ferndrive.co.nz`.

## Files modified for staging

- `vercel.json` — emptied `crons: []` so Hobby accepts the deploy
- `vercel-prod.json` — preserved original cron config (Vercel ignores
  this file; use for restore)
- `middleware.ts` — STAGING_MODE bypass for admin subdomain (pending)

## Vercel env vars set for staging

All values match `.env.local` EXCEPT:

- `CRON_SECRET` — regenerated (`openssl rand -hex 32`)
- `NEXT_SERVER_ACTIONS_ENCRYPTION_KEY` — regenerated
  (`openssl rand -base64 32`)
- `RATE_LIMIT_SALT` — regenerated (`openssl rand -hex 32`)
- `NEXT_PUBLIC_APP_URL` — set to Vercel URL
- `ADMIN_HOST` — placeholder (no real admin subdomain yet)
- `RESEND_FROM_EMAIL` — `onboarding@resend.dev` (sandbox)
- `STRIPE_WEBHOOK_SECRET` — new test webhook created for staging URL
- `STAGING_MODE` — `true` (once middleware patch ships)

## Revert checklist (do these before production launch)

### Domain
- [ ] Client registers `ferndrive.co.nz`
- [ ] Add apex + www + admin subdomain to Vercel
- [ ] DNS records in registrar (or Cloudflare)
- [ ] SSL certificates issued

### Env vars
- [ ] `NEXT_PUBLIC_APP_URL=https://ferndrive.co.nz`
- [ ] `ADMIN_HOST=admin.ferndrive.co.nz`
- [ ] `RESEND_FROM_EMAIL=noreply@ferndrive.co.nz`
- [ ] Remove or set `STAGING_MODE=false`
- [ ] Regenerate `CRON_SECRET`, `NEXT_SERVER_ACTIONS_ENCRYPTION_KEY`,
  `RATE_LIMIT_SALT` fresh for production

### Resend
- [ ] Verify `ferndrive.co.nz` domain in Resend
- [ ] Update `RESEND_FROM_EMAIL`

### Stripe
- [ ] Stripe live mode cutover (business verification, live keys)
- [ ] New webhook: `https://ferndrive.co.nz/api/webhooks/stripe`
- [ ] Update `STRIPE_SECRET_KEY`, `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY`,
  `STRIPE_WEBHOOK_SECRET`

### Database
- [ ] Split dev/prod Supabase projects (currently shared)
- [ ] Production project upgraded to Pro (backups + PITR)
- [ ] Update `DATABASE_URL`, `NEXT_PUBLIC_SUPABASE_URL`,
  `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`

### Crons
- [ ] Upgrade Vercel to Pro (required for sub-daily crons)
- [ ] `cp vercel-prod.json vercel.json && rm vercel-prod.json`
- [ ] Commit + push → auto-deploy
- [ ] Delete or pause QStash schedules (Vercel crons take over)
- [ ] Verify all 6 crons in Vercel → Crons tab

### Middleware
- [ ] Revert STAGING_MODE bypass in `middleware.ts`
- [ ] Verify `/admin/*` on apex redirects to `/`
- [ ] Verify `admin.ferndrive.co.nz/admin/*` works

### Verification
- [ ] First real payment with real card ($1 test)
- [ ] Email delivery to non-owner address
- [ ] Cron runs on schedule
- [ ] Backup verification
- [ ] UAT sign-off
