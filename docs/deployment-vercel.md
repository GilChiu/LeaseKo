# Deploying to Vercel

Two Vercel projects from this one repository, both in Singapore (`sin1`), next to the database.

| Project | Root Directory | Framework preset |
| --- | --- | --- |
| `leaseko-api` | `apps/api` | NestJS |
| `leaseko-web` | `apps/web` | Next.js |

Vercel runs `apps/api/src/main.ts` as a single function. `apps/api/vercel.json` schedules the daily reminder scan at 00:00 UTC (08:00 Manila). On the Hobby plan it runs at some point within that hour. Vercel runs crons only on production deployments and does not retry a failed run.

## Services

- **Supabase**: Postgres, plus a **private** Storage bucket and an S3 access key.
- **Upstash QStash**: delivers background jobs to `POST /api/v1/internal/jobs/:queue`, signed.
- **Clerk** and **Stripe**: use test keys until launch. Point a Stripe webhook at `/api/v1/billing/webhook`.

## Environment variables: API

The API refuses to start if a required value is missing. `apps/api/.env.example` describes each one.

| Variable | Value |
| --- | --- |
| `DATABASE_URL` | Supabase transaction pooler (port 6543), with `?pgbouncer=true` |
| `DIRECT_URL` | Supabase session pooler (port 5432) |
| `FRONTEND_URL` | Public URL of `leaseko-web`, no trailing slash (used for CORS) |
| `API_PUBLIC_URL` | Public URL of `leaseko-api`, no path |
| `CLERK_SECRET_KEY` | Clerk dashboard |
| `QUEUE_DRIVER` | `qstash` |
| `QSTASH_TOKEN`, `QSTASH_CURRENT_SIGNING_KEY`, `QSTASH_NEXT_SIGNING_KEY` | Upstash console |
| `QSTASH_URL` | Only if the Upstash console shows a region-specific URL |
| `CRON_SECRET` | Random, 16+ letters and digits |
| `STORAGE_DRIVER` | `s3` |
| `S3_ENDPOINT`, `S3_REGION`, `S3_BUCKET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY` | Supabase Storage S3 settings |
| `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `STRIPE_PRICE_STARTER`, `STRIPE_PRICE_GROWTH`, `STRIPE_PRICE_PRO` | Stripe dashboard |

## Environment variables: web

`NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY`, and the `NEXT_PUBLIC_CLERK_*_URL` values from `apps/web/.env.example`. `NEXT_PUBLIC_*` values are fixed at build time, so redeploy after changing one.

## Database migrations

Deploying does **not** run migrations. After merging a PR that contains one, run `prisma migrate deploy` against that environment's database.

## Known limits

- Documents are limited to 4 MB because Vercel rejects request bodies over 4.5 MB.
- `EMAIL_DRIVER` supports only `log`: notifications are recorded but no email is sent.
