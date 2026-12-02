# SECURITY_TEST_PLAN.md — VISIONATRIX WEB

## 1. Test Environment
- **Target:** Local Next.js production build (`next start -p 3199`) connected to Supabase project `budgwrvzugszephovuwu`.
- **Execution Command:** `node SECURITY_REGRESSION_TESTS.mjs`
- **Test Data:** Synthetic non-destructive payloads and non-existent UUIDs so production records remain untouched.

## 2. Attack Scenarios & Verification Criteria

| # | Scenario | Expected Result |
|---|---|---|
| 1 | Unauthenticated `GET /api/admin/verify` | HTTP `401` |
| 2 | Tampered / forged `vx_admin_session` cookie on `/api/admin/proposals` | HTTP `401` |
| 3 | Cookie-less brute-force login (6 rapid wrong passcodes from same IP) | 6th request returns HTTP `429 Too Many Requests` |
| 4 | Valid login with `ADMIN_PASSCODE` | HTTP `200` + `HttpOnly; SameSite=lax` cookie |
| 5 | Unauthenticated requests to all 12 `/api/admin/*` and `/api/upload/presigned` routes | All 12 return HTTP `401` |
| 6 | Cross-origin (`Origin: https://evil-attacker.example`) state-changing requests | HTTP `403 Forbidden` |
| 7 | Stored XSS payload (`javascript:alert(1)`) in project `image` / `liveUrl` | HTTP `400 Bad Request` |
| 8 | Mass assignment & invalid status on `PATCH /api/admin/proposals` | HTTP `400 Bad Request` |
| 9 | Upload `image/svg+xml`, mismatched `.html` extension, or omitted `fileSize` | HTTP `400 Bad Request` |
| 10 | SSRF probes (`http://127.0.0.1/`, `https://169.254.169.254/`, `https://[::1]/`) | HTTP `400` / `403` |
| 11 | Open proxy probe to unregistered external host (`https://evil-phishing.example/`) | HTTP `403` |
| 12 | Token replay after `DELETE /api/admin/verify` logout | HTTP `401` |
| 13 | Direct Supabase `anon`-key `SELECT` on `proposals` | HTTP `401` / `403` |
| 14 | Direct Supabase `anon`-key `POST` on `projects` | HTTP `401` / `403` |
| 15 | Direct Supabase `anon`-key `RPC reorder_projects` | HTTP `401` / `403` |
| 16 | Security headers on `/` and `/admin-1411` | Strict CSP (no `script-src https:`), `X-Frame-Options: DENY`, `nosniff`, `Cache-Control: no-store` on `/admin-1411` |

## 3. Latest Execution Results
- **Build (`npx next build --webpack`):** Passed (exit code `0`, TypeScript checked in `3.6s`).
- **Regression Suite (`node SECURITY_REGRESSION_TESTS.mjs`):** **18 passed, 0 failed**.
