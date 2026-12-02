# SECURITY_AUDIT.md — VISIONATRIX WEB

**Audit Date:** 2026-12-02  
**Target:** `VISIONATRIX_WEB` (Next.js 16 App Router + Supabase PostgreSQL + Cloudflare R2)  
**Scope:** Full-stack architecture, authentication, authorization (IDOR/BOLA/BFLA), database RLS, APIs, proxy/SSRF, file uploads, frontend XSS/CSP, dependencies, and infrastructure.

---

## 1. Security Architecture Inventory

| Layer | Technology / Component | Role |
|---|---|---|
| **Frontend / SSR** | Next.js `16.3.4`, React `19.2.4`, Tailwind CSS `4`, Three.js / GSAP / Framer Motion | Public agency showcase (`/`) and private admin console (`/admin-1411`) |
| **Authentication** | Custom HMAC-SHA256 signed HttpOnly cookie (`vx_admin_session`) via `/api/admin/verify` | Single-admin passcode verification (`ADMIN_PASSCODE`) |
| **API Layer** | Next.js Route Handlers (`/api/proposals`, `/api/proxy`, `/api/upload/presigned`, `/api/admin/*`) | Public proposal ingestion, live site preview proxy, R2 presigned upload, admin CRUD |
| **Database** | Supabase PostgreSQL (`budgwrvzugszephovuwu`) — `projects`, `services`, `testimonials`, `proposals` + `public.reorder_projects(text[])` | Portfolio catalog & customer inquiry/proposal PII storage |
| **Object Storage** | Cloudflare R2 (`@aws-sdk/client-s3` + presigned `PutObjectCommand`) | Admin media uploads (images/videos) |
| **Security Headers** | `src/middleware.ts` | CSP, HSTS, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy` |

---

## 2. Vulnerability Findings (Pre-Remediation)

| ID | Severity | Category | Component / Location | Finding | Status |
|---|---|---|---|---|---|
| **SEC-01** | **CRITICAL** | Database / RLS / PII Exposure | Supabase `projects`, `services`, `testimonials`, `proposals` | All 4 tables had permissive `ALL (qual: true, with_check: true)` RLS policies for `{public}`, allowing anyone with the bundled `NEXT_PUBLIC_SUPABASE_ANON_KEY` to dump all customer PII from `proposals` and tamper with/delete all rows. | **FIXED** |
| **SEC-02** | **CRITICAL** | Auth / Hardcoded Secret | `src/utils/adminAuth.ts`, `src/app/api/admin/verify/route.ts` | Hardcoded fallback passcode `"141104"` if `ADMIN_PASSCODE` was unset; raw passcode used directly as HMAC key; logout did not revoke session tokens server-side. | **FIXED** |
| **SEC-03** | **CRITICAL** | Auth / Rate-Limit Bypass | `src/app/api/admin/verify/route.ts` | Brute-force rate limiting relied solely on a client-supplied cookie (`vx_admin_ratelimit`); attackers omitting cookies bypassed rate limits entirely. | **FIXED** |
| **SEC-04** | **HIGH** | SSRF / Open Proxy / Same-Origin XSS | `src/app/api/proxy/route.ts` | Unauthenticated proxy fetched arbitrary external domains (`redirect: "follow"`), served external HTML on `visionatrix.site` origin without `sandbox` CSP (Same-Origin XSS), lacked IPv6/integer IP checks, and interpolated unescaped `targetUrl` into error HTML (Reflected XSS). | **FIXED** |
| **SEC-05** | **HIGH** | File Upload / Stored XSS | `src/app/api/upload/presigned/route.ts` | Accepted `image/svg+xml` (Stored XSS risk), did not validate file extensions against MIME, and skipped size checks when `fileSize` was omitted. | **FIXED** |
| **SEC-06** | **HIGH** | Mass Assignment / Stored XSS / Info Leak | `src/app/api/admin/proposals/route.ts`, `projects/route.ts`, `proposals/route.ts`, `SafariSandboxModal.tsx` | `PATCH /api/admin/proposals` allowed overwriting PII fields; project URLs (`liveUrl`, `image`, `videoUrl`) allowed `javascript:` URIs; 500 errors leaked raw DB `error.message`; `reorder_projects` silently returned success on RPC error; `reorder_projects` RPC was executable by `anon` with mutable `search_path`. | **FIXED** |
| **SEC-07** | **HIGH** | Dependency Vulnerabilities | `package.json` (`next@16.3.4`, transitive dev deps) | `pnpm audit` identified 32 advisories (4 critical, 11 high, 15 moderate, 2 low), including Next.js advisories patched in `>=16.4.5` and dev-tool transitive advisories. | **OPEN (Tracked)** |
| **SEC-08** | **MEDIUM** | CSP / CSRF / Fail-Open Admin DB | `src/middleware.ts`, `src/utils/supabaseServer.ts`, `/api/admin/*` | `script-src` allowed wildcard `https:` and `'unsafe-eval'` in prod; no `Origin`/`Referer` check on state-changing APIs; `getSupabaseAdmin()` silently fell back to `anon` key in non-prod; no `Cache-Control: no-store` on `/admin-1411`; no structured security audit logging. | **FIXED** |
| **SEC-09** | **LOW** | Serverless Rate-Limit Scope | `src/utils/rateLimiter.ts`, `src/utils/adminAuth.ts` | In-memory rate-limit `Map` and `revokedTokens` `Map` are per-process/instance rather than distributed (e.g., Redis/Upstash). | **OPEN (Tracked)** |

---

## 3. Role & Authorization Matrix (Alice vs Bob / Public vs Admin)

- **Unauthenticated Public Visitor:**
  - Allowed: Read public `projects`, `services`, `testimonials`; submit a new proposal via `POST /api/proposals` (rate-limited, `service_role` insert only); proxy/check registered portfolio `liveUrl`s via `GET /api/proxy`.
  - Denied: `GET/PATCH/DELETE` on `proposals` (DB & API); `POST/PUT/DELETE` on `projects`, `services`, `testimonials`; `POST /api/upload/presigned`; `rpc('reorder_projects')`; arbitrary external host proxying.
- **Authenticated Admin (`/admin-1411`):**
  - Requires valid HMAC-SHA256 `vx_admin_session` HttpOnly cookie + Same-Origin `Origin`/`Referer`.
  - Can manage `projects`, `services`, `testimonials`, `proposals`, and request R2 presigned upload URLs.
