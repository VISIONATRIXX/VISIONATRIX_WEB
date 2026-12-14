# SECURITY_DEPLOYMENT_CHECKLIST.md — VISIONATRIX WEB

Complete the following steps before and during production deployment:

## 1. Environment Variables & Secrets
- [ ] Set a strong, high-entropy `ADMIN_PASSCODE` in production environment variables (do **not** reuse `"141104"` or any legacy default).
- [ ] Set a separate 32+ byte random `ADMIN_SESSION_SECRET` (`openssl rand -hex 32`) in production so session signing is independent of the login passcode.
- [ ] Verify `DATABASE_URL` (Neon PostgreSQL pooled connection string with `sslmode=require`) is configured as a server-only secret (never prefixed with `NEXT_PUBLIC_`), and remove any legacy `SUPABASE_*` variables.
- [ ] Verify `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET_NAME`, and `R2_PUBLIC_DOMAIN` are configured as server-only secrets.

## 2. Database & Migrations (Neon PostgreSQL)
- [x] Migrated schema (`projects`, `services`, `testimonials`, `proposals`, `public.reorder_projects(text[])`) and data to Neon PostgreSQL (`neondb`).
- [ ] Verify production `DATABASE_URL` points to the live Neon pooled endpoint and `/api/catalog` returns the expected catalog items without exposing `proposals` PII.

## 3. Dependencies & Framework Upgrades
- [ ] Schedule a maintenance window to upgrade `next` and `eslint-config-next` from `16.3.4` to the latest patched `16.4.x+` release (or `16.x` patched minor) and re-run `pnpm audit` + full E2E verification.
- [ ] Audit Cloudflare R2 bucket CORS and public access policy so only intended origins can upload via presigned URLs and `uploads/` serves objects with `X-Content-Type-Options: nosniff`.

## 4. Verification Before Go-Live
- [ ] Run `npx next build --webpack` (or `pnpm build`).
- [ ] Run `node SECURITY_REGRESSION_TESTS.mjs` against staging/local production build and confirm 18/18 pass.
- [ ] Monitor server security JSON logs (`[level="SECURITY"]`) for `auth_failure`, `auth_rate_limited`, `csrf_origin_mismatch`, and `ssrf_blocked` events.
