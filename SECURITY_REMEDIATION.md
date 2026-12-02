# SECURITY_REMEDIATION.md — VISIONATRIX WEB

This document records the exact security fixes implemented and verified during the audit.

---

## Fixes Implemented

### 1. Database RLS & Function Hardening (Supabase Migration `harden_rls_and_reorder_projects`)
- **Dropped permissive policies:** Removed `"Allow full access to projects"`, `"Allow full access to services"`, `"Allow full access to testimonials"`, and `"Allow full access to proposals"`.
- **Locked down `public.proposals` (PII):** Enabled RLS with zero policies for `anon`/`authenticated` and executed `REVOKE ALL ON TABLE public.proposals FROM anon, authenticated`. All reads/writes now occur exclusively via server-side `service_role` APIs.
- **Locked down catalog tables:** Created `SELECT`-only policies for `anon, authenticated` on `projects`, `services`, and `testimonials`, and revoked `INSERT, UPDATE, DELETE` from `anon, authenticated`.
- **Hardened `public.reorder_projects(text[])`:** Set `search_path = public, pg_catalog` (resolving Supabase Advisor `function_search_path_mutable`) and revoked `EXECUTE` from `PUBLIC, anon, authenticated`, granting it only to `service_role`.

### 2. Authentication, Session Management & Brute-Force Protection
- **Files:** `src/utils/adminAuth.ts`, `src/app/api/admin/verify/route.ts`, `src/utils/supabaseServer.ts`
- Removed hardcoded `"141104"` passcode fallback (`getAdminPasscode()` fails closed when `ADMIN_PASSCODE` is unset).
- Implemented domain-separated session signing key derivation (`ADMIN_SESSION_SECRET` or `SHA256("visionatrix:session:v2:" + passcode)`).
- Added `issuedAt`, `expiresAt`, and unique `jti` UUID to session tokens, plus immediate server-side revocation (`revokeSignedToken`) on `DELETE /api/admin/verify`.
- Added server-side IP rate limiting (`checkRateLimit`) alongside the signed cookie rate limiter so omitting cookies cannot bypass brute-force lockout.
- Removed non-prod `anon` fallback from `getSupabaseAdmin()` in `src/utils/supabaseServer.ts`.

### 3. API Authorization, CSRF, Mass Assignment & Input Validation
- **Files:** `src/app/api/proposals/route.ts`, `src/app/api/admin/proposals/route.ts`, `src/app/api/admin/projects/route.ts`, `src/app/api/admin/services/route.ts`, `src/app/api/admin/testimonials/route.ts`
- Added `verifySameOrigin(request)` CSRF Origin/Referer enforcement on all state-changing routes.
- Updated `POST /api/proposals` to use `getSupabaseAdmin()`.
- Fixed mass assignment on `PATCH /api/admin/proposals` so only `status` can be modified.
- Added `isSafeHttpOrRelativeUrl` validation on `image`, `details.videoUrl`, `details.liveUrl`, and `details.images` in `projects/route.ts` and `toSafeLiveHref` in `src/components/works/SafariSandboxModal.tsx`.
- Enforced strict length/array caps across all APIs and eliminated raw database `error.message` leakage in HTTP 500 responses.
- Fixed `reorder_projects` error handling in `projects/route.ts` to return HTTP 500 on failure.

### 4. SSRF, Open Proxy & XSS Hardening
- **File:** `src/app/api/proxy/route.ts`
- Restricted proxy targets to hostnames registered in the `projects` table (`isRegisteredProjectHost`), eliminating open-proxy abuse.
- Expanded `isPrivateHost` to block IPv6 loopback/link-local/ULA/IPv4-mapped addresses and single-token obfuscated IPs.
- Disabled blind redirect following (`redirect: "manual"`) and re-validated single-hop redirect targets.
- Added `Content-Security-Policy: sandbox allow-scripts allow-forms allow-popups` (without `allow-same-origin`) and `X-Content-Type-Options: nosniff` on proxied HTML.
- HTML-escaped `targetUrl` in the error fallback template to prevent Reflected XSS.

### 5. File Upload Hardening
- **File:** `src/app/api/upload/presigned/route.ts`
- Replaced `image/*` prefix check with an explicit MIME-to-extension allowlist (excluding `image/svg+xml`).
- Enforced `path.basename` sanitization, extension/MIME matching, and mandatory `fileSize` validation bound to `PutObjectCommand` `ContentLength`.

### 6. Security Headers & Audit Logging
- **Files:** `src/middleware.ts`, `src/utils/securityLog.ts`, `src/app/admin-1411/page.tsx`
- Removed wildcard `https:` from `script-src`, restricted `'unsafe-eval'` to development mode, added `upgrade-insecure-requests` in production, and added `Cache-Control: no-store` on `/admin-1411`.
- Added structured server-side JSON security audit logging (`logSecurityEvent`) across auth, admin mutations, CSRF rejections, SSRF blocks, and upload presigns.
- Removed unused `supabase` client import from `src/app/admin-1411/page.tsx`.
