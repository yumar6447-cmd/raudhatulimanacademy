# Deployment, Paystack Webhook, Backups & Restore Guide

## 1. Supabase Database Setup
Run all migrations in `supabase/migrations/` in order inside your Supabase **SQL Editor**:
1. `0001_phase1_core.sql`
2. `0002_phase2_cms.sql`
3. `0003_phase3_registration.sql`
4. `0004_phase4_academics_attendance.sql`
5. `0005_phase5_fees_payments.sql`
6. `0006_phase6_results_tahfiz.sql`
7. `0007_phase7_entrepreneurship.sql`
8. `0008_phase8_chat_notifications_vacancies.sql`

Then run `supabase/seed_demo.sql` to create the initial `2026/2027` session, `First` term, and starter classes.

## 2. Environment Variables (`.env.local` / Vercel)
Set these in Vercel **Project Settings → Environment Variables**:
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY`
- `NEXT_PUBLIC_APP_URL` (your live domain, e.g. `https://raudhatulimanacademy.vercel.app`)
- `NEXT_PUBLIC_PAYSTACK_PUBLIC_KEY`
- `PAYSTACK_SECRET_KEY`

## 3. Deploying to Vercel (Public Link)
1. Push this repository to GitHub (`https://github.com/yumar6447-cmd/raudhatulimanacademy.git`).
2. Sign in to [Vercel](https://vercel.com) with GitHub → **Add New Project** → import `raudhatulimanacademy`.
3. Add the environment variables above and click **Deploy**.
4. In your **Paystack Dashboard → Settings → API Keys & Webhooks**, set the Webhook URL to:
   `https://<your-domain>/api/payments/webhook/paystack`

## 4. Automatic Backups & Restore Verification
- **Automatic Daily Backups:** Enable **Daily Backups** (or Point-in-Time Recovery) in **Supabase Dashboard → Database → Backups**.
- **Testing a Restore (Recommended Quarterly):**
  1. Download the latest daily backup or trigger a restore to a **Supabase Staging/Branch project**.
  2. Verify row counts on `profiles`, `students`, `invoices`, `payments`, `receipts`, and `results`.
  3. Point a staging `.env.local` to the restored project and verify `/verify-receipt/<token>` and `/portal/admin` load cleanly.
