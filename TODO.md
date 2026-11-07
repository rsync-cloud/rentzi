# Staging → Production Revert Checklist

When the client registers `ferndrive.co.nz`:

- [ ] Add `ferndrive.co.nz` and `admin.ferndrive.co.nz` as domains in Vercel
- [ ] Update `NEXT_PUBLIC_APP_URL=https://ferndrive.co.nz` in Vercel env vars
- [ ] Update `ADMIN_HOST=admin.ferndrive.co.nz` in Vercel env vars
- [ ] Remove `STAGING_MODE=true` from Vercel env vars (or set to false)
- [ ] Verify `ferndrive.co.nz` domain in Resend
- [ ] Update `RESEND_FROM_EMAIL=noreply@ferndrive.co.nz` in Vercel env vars
- [ ] Create new Stripe webhook for `https://ferndrive.co.nz/api/webhooks/stripe`
- [ ] Update `STRIPE_WEBHOOK_SECRET` in Vercel env vars
- [ ] Restore Vercel crons: `cp vercel-prod.json vercel.json && git push`
  (only after upgrading to Vercel Pro — Hobby can't run sub-daily crons)
- [ ] Upgrade to Vercel Pro (required for restored crons)
- [ ] Remove QStash schedules (Vercel crons take over)
- [ ] Redeploy
- [ ] Verify `/admin/*` on apex redirects to `/` (original behaviour restored)
- [ ] Verify `admin.ferndrive.co.nz/admin/*` works
- [ ] Verify all six crons run on Vercel's cron schedule (check Vercel → Crons tab)
