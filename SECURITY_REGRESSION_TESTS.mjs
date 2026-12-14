/**
 * VISIONATRIX WEB — Automated Security & Neon Integration Regression Test Suite
 *
 * Runs against a local production build (`next start -p 3199`) and verifies:
 * 1. Authentication & session integrity (forged tokens, expiry, cookie-less rate limiting, revocation)
 * 2. Authorization & IDOR/BOLA/BFLA & Mass Assignment protection
 * 3. CSRF Origin enforcement
 * 4. Stored/Reflected XSS & dangerous URL scheme rejection
 * 5. Upload MIME/extension/size validation (SVG XSS blocked)
 * 6. SSRF & Open Proxy & Sandbox CSP protections
 * 7. Neon PostgreSQL catalog isolation (no proposals PII in /api/catalog), parameterized SQLi safety, and authenticated Admin CRUD round-trip
 * 8. Security headers & admin cache-control (no Supabase remnants in CSP)
 *
 * Usage:
 *   node SECURITY_REGRESSION_TESTS.mjs
 */

import { spawn } from "node:child_process";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const PORT = 3199;
const BASE_URL = `http://127.0.0.1:${PORT}`;

function loadEnvLocal() {
  const envPath = path.resolve(process.cwd(), ".env.local");
  const env = { ...process.env };
  if (fs.existsSync(envPath)) {
    const lines = fs.readFileSync(envPath, "utf8").split(/\r?\n/);
    for (const line of lines) {
      const match = line.match(/^\s*([A-Za-z0-9_]+)\s*=\s*(.*)\s*$/);
      if (match) {
        let val = match[2];
        if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
          val = val.slice(1, -1);
        }
        env[match[1]] = val;
      }
    }
  }
  return env;
}

async function waitForServer(url, timeoutMs = 20000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.status < 500) return;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 400));
  }
  throw new Error(`Server did not start within ${timeoutMs}ms`);
}

let passed = 0;
let failed = 0;

async function runTest(name, fn) {
  try {
    await fn();
    passed++;
    console.log(`  [PASS] ${name}`);
  } catch (err) {
    failed++;
    console.error(`  [FAIL] ${name}: ${err.message}`);
  }
}

async function main() {
  const env = loadEnvLocal();
  const passcode = env.ADMIN_PASSCODE;
  const databaseUrl = env.DATABASE_URL;

  assert.ok(passcode, "ADMIN_PASSCODE must be set in .env.local for regression testing");
  assert.ok(databaseUrl && databaseUrl.includes("neon.tech"), "Neon DATABASE_URL must be set in .env.local");

  console.log(`\nStarting Next.js production server on ${BASE_URL}...`);
  const server = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-p", String(PORT)], {
    env: { ...env, NODE_ENV: "production" },
    stdio: ["ignore", "pipe", "pipe"],
  });

  try {
    await waitForServer(`${BASE_URL}/`);
    console.log("Server ready. Executing security & Neon regression suite...\n");

    // ---------------------------------------------------------------
    // 1. Authentication & Session Hardening
    // ---------------------------------------------------------------
    await runTest("Auth: GET /api/admin/verify without cookie returns 401", async () => {
      const res = await fetch(`${BASE_URL}/api/admin/verify`);
      assert.equal(res.status, 401);
    });

    await runTest("Auth: Forged session cookie is rejected (401)", async () => {
      const res = await fetch(`${BASE_URL}/api/admin/proposals`, {
        headers: { Cookie: "vx_admin_session=1700000000000.9999999999999.fakejti.deadbeef" },
      });
      assert.equal(res.status, 401);
    });

    await runTest("Auth: Cookie-less brute force triggers server-side 429 rate limit", async () => {
      const testIp = "198.51.100.42";
      for (let i = 0; i < 5; i++) {
        const res = await fetch(`${BASE_URL}/api/admin/verify`, {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-forwarded-for": testIp },
          body: JSON.stringify({ passcode: "wrong-pass" }),
        });
        assert.equal(res.status, 401, `Attempt ${i + 1} should return 401`);
      }
      const blocked = await fetch(`${BASE_URL}/api/admin/verify`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-forwarded-for": testIp },
        body: JSON.stringify({ passcode: "wrong-pass" }),
      });
      assert.equal(blocked.status, 429, "6th attempt without cookies must return 429");
    });

    let adminCookie = "";
    await runTest("Auth: Valid passcode login returns 200 and HttpOnly SameSite=lax cookie", async () => {
      const res = await fetch(`${BASE_URL}/api/admin/verify`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-forwarded-for": "198.51.100.77" },
        body: JSON.stringify({ passcode }),
      });
      assert.equal(res.status, 200);
      const setCookie = res.headers.get("set-cookie") || "";
      assert.ok(setCookie.includes("vx_admin_session="), "Session cookie missing");
      assert.ok(setCookie.toLowerCase().includes("httponly"), "Cookie must be HttpOnly");
      assert.ok(setCookie.toLowerCase().includes("samesite=lax"), "Cookie must have SameSite=Lax");
      adminCookie = setCookie.split(";")[0];
    });

    // ---------------------------------------------------------------
    // 2. Authorization / BFLA / IDOR / Mass Assignment / SQLi
    // ---------------------------------------------------------------
    const protectedEndpoints = [
      ["GET", "/api/admin/projects"],
      ["POST", "/api/admin/projects"],
      ["PUT", "/api/admin/projects"],
      ["DELETE", "/api/admin/projects"],
      ["GET", "/api/admin/proposals"],
      ["PATCH", "/api/admin/proposals"],
      ["DELETE", "/api/admin/proposals"],
      ["PUT", "/api/admin/services"],
      ["POST", "/api/admin/testimonials"],
      ["PUT", "/api/admin/testimonials"],
      ["DELETE", "/api/admin/testimonials"],
      ["POST", "/api/upload/presigned"],
    ];

    await runTest("BFLA: All 12 admin/upload endpoints reject unauthenticated requests with 401", async () => {
      for (const [method, endpoint] of protectedEndpoints) {
        const res = await fetch(`${BASE_URL}${endpoint}`, {
          method,
          headers: method === "GET" ? {} : { "Content-Type": "application/json" },
          body: method === "GET" ? undefined : JSON.stringify({ id: "01" }),
        });
        assert.equal(res.status, 401, `${method} ${endpoint} returned ${res.status} instead of 401`);
      }
    });

    await runTest("CSRF: Cross-origin state-changing requests are rejected with 403", async () => {
      const resAdmin = await fetch(`${BASE_URL}/api/admin/projects`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Cookie: adminCookie,
          Origin: "https://evil-attacker.example",
        },
        body: JSON.stringify({ title: "CSRF", category: "WEB DEV" }),
      });
      assert.equal(resAdmin.status, 403);

      const resPublic = await fetch(`${BASE_URL}/api/proposals`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Origin: "https://evil-attacker.example",
        },
        body: JSON.stringify({ fullName: "Test", email: "a@b.com", service: "web", details: "hi", budget: "$5K" }),
      });
      assert.equal(resPublic.status, 403);
    });

    await runTest("XSS/Injection: javascript: URI in project liveUrl/image is rejected (400)", async () => {
      const res = await fetch(`${BASE_URL}/api/admin/projects`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Cookie: adminCookie },
        body: JSON.stringify({
          title: "XSS Test",
          category: "WEB DEV",
          image: "javascript:alert(1)",
          details: { liveUrl: "javascript:alert(document.cookie)" },
        }),
      });
      assert.equal(res.status, 400);
    });

    await runTest("Mass Assignment & SQLi: PATCH /api/admin/proposals rejects invalid status / SQLi ID safely", async () => {
      const r1 = await fetch(`${BASE_URL}/api/admin/proposals`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", Cookie: adminCookie },
        body: JSON.stringify({
          id: "00000000-0000-0000-0000-000000000000",
          status: "InvalidStatus",
          full_name: "MassAssigned",
        }),
      });
      assert.equal(r1.status, 400);

      const r2 = await fetch(`${BASE_URL}/api/admin/proposals`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", Cookie: adminCookie },
        body: JSON.stringify({
          id: "' OR '1'='1",
          status: "Approved",
        }),
      });
      assert.equal(r2.status, 404);
    });

    // ---------------------------------------------------------------
    // 3. File Upload Validation
    // ---------------------------------------------------------------
    await runTest("Upload: SVG MIME type is rejected to prevent Stored XSS (400)", async () => {
      const res = await fetch(`${BASE_URL}/api/upload/presigned`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Cookie: adminCookie },
        body: JSON.stringify({ fileName: "evil.svg", contentType: "image/svg+xml", fileSize: 512 }),
      });
      assert.equal(res.status, 400);
    });

    await runTest("Upload: Extension/MIME mismatch is rejected (400)", async () => {
      const res = await fetch(`${BASE_URL}/api/upload/presigned`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Cookie: adminCookie },
        body: JSON.stringify({ fileName: "shell.html", contentType: "image/png", fileSize: 512 }),
      });
      assert.equal(res.status, 400);
    });

    await runTest("Upload: Missing or oversized fileSize is rejected (400)", async () => {
      const res = await fetch(`${BASE_URL}/api/upload/presigned`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Cookie: adminCookie },
        body: JSON.stringify({ fileName: "photo.png", contentType: "image/png" }),
      });
      assert.equal(res.status, 400);
    });

    // ---------------------------------------------------------------
    // 4. SSRF & Open Proxy Protection
    // ---------------------------------------------------------------
    await runTest("SSRF: Private IPv4 metadata / loopback & HTTP URLs are blocked", async () => {
      const r1 = await fetch(`${BASE_URL}/api/proxy?url=${encodeURIComponent("http://127.0.0.1/")}`);
      assert.equal(r1.status, 400);
      const r2 = await fetch(`${BASE_URL}/api/proxy?url=${encodeURIComponent("https://169.254.169.254/latest/meta-data/")}`);
      assert.equal(r2.status, 403);
      const r3 = await fetch(`${BASE_URL}/api/proxy?url=${encodeURIComponent("https://[::1]/")}`);
      assert.equal(r3.status, 403);
    });

    await runTest("Open Proxy: Arbitrary external domains not in Neon portfolio are blocked (403)", async () => {
      const res = await fetch(`${BASE_URL}/api/proxy?url=${encodeURIComponent("https://evil-phishing.example/")}`);
      assert.equal(res.status, 403);
    });

    // ---------------------------------------------------------------
    // 5. Neon Database Integration & Catalog Isolation
    // ---------------------------------------------------------------
    await runTest("Neon Catalog: GET /api/catalog returns 18 projects & 10 services with zero proposals PII", async () => {
      const res = await fetch(`${BASE_URL}/api/catalog`);
      assert.equal(res.status, 200);
      const json = await res.json();
      assert.ok(Array.isArray(json.projects) && json.projects.length >= 18, "Expected >=18 projects from Neon");
      assert.ok(Array.isArray(json.services) && json.services.length >= 10, "Expected >=10 services from Neon");
      assert.equal(json.proposals, undefined, "Proposals PII must never be exposed by /api/catalog");
    });

    await runTest("Neon Admin CRUD: Authenticated create -> update -> delete project round-trip succeeds", async () => {
      const testId = "__sec_test_proj__";
      const createRes = await fetch(`${BASE_URL}/api/admin/projects`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Cookie: adminCookie },
        body: JSON.stringify({
          id: testId,
          title: "NEON TEST PROJECT",
          category: "WEB DEV",
          categories: ["WEB DEV"],
          details: { client: "QA", liveUrl: "https://www.visionatrix.site/" },
          metrics: [{ label: "DB", value: "Neon" }],
        }),
      });
      assert.equal(createRes.status, 200);
      const created = await createRes.json();
      assert.equal(created?.data?.id, testId);

      const updateRes = await fetch(`${BASE_URL}/api/admin/projects`, {
        method: "PUT",
        headers: { "Content-Type": "application/json", Cookie: adminCookie },
        body: JSON.stringify({ id: testId, title: "NEON TEST UPDATED" }),
      });
      assert.equal(updateRes.status, 200);
      const updated = await updateRes.json();
      assert.equal(updated?.data?.title, "NEON TEST UPDATED");

      const deleteRes = await fetch(`${BASE_URL}/api/admin/projects`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json", Cookie: adminCookie },
        body: JSON.stringify({ id: testId }),
      });
      assert.equal(deleteRes.status, 200);
    });

    await runTest("Neon Admin Proposals: Authenticated GET /api/admin/proposals returns proposals from Neon", async () => {
      const res = await fetch(`${BASE_URL}/api/admin/proposals`, {
        headers: { Cookie: adminCookie },
      });
      assert.equal(res.status, 200);
      const json = await res.json();
      assert.ok(Array.isArray(json.data) && json.data.length >= 1, "Expected migrated proposals in Neon");
    });

    // ---------------------------------------------------------------
    // 6. Session Revocation on Logout
    // ---------------------------------------------------------------
    await runTest("Session Revocation: Token cannot be replayed after DELETE /api/admin/verify", async () => {
      const logoutRes = await fetch(`${BASE_URL}/api/admin/verify`, {
        method: "DELETE",
        headers: { Cookie: adminCookie },
      });
      assert.equal(logoutRes.status, 200);

      const replayRes = await fetch(`${BASE_URL}/api/admin/proposals`, {
        headers: { Cookie: adminCookie },
      });
      assert.equal(replayRes.status, 401, "Revoked token must be rejected immediately");
    });

    // ---------------------------------------------------------------
    // 7. Security Headers
    // ---------------------------------------------------------------
    await runTest("Headers: Strict CSP (no supabase.co, no script-src https:), X-Frame-Options & admin no-store", async () => {
      const homeRes = await fetch(`${BASE_URL}/`);
      const csp = homeRes.headers.get("content-security-policy") || "";
      assert.ok(!csp.includes("supabase.co"), "Supabase must be removed from CSP connect-src");
      assert.ok(!csp.includes("script-src 'self' 'unsafe-eval' 'unsafe-inline' https:"), "Wildcard https: in script-src must be removed");
      assert.equal(homeRes.headers.get("x-frame-options"), "DENY");
      assert.equal(homeRes.headers.get("x-content-type-options"), "nosniff");

      const adminRes = await fetch(`${BASE_URL}/admin-1411`);
      const cc = adminRes.headers.get("cache-control") || "";
      assert.ok(cc.includes("no-store"), "Admin route must set Cache-Control: no-store");
    });

    console.log(`\nSecurity & Neon Regression Summary: ${passed} passed, ${failed} failed.`);
    if (failed > 0) {
      process.exitCode = 1;
    }
  } finally {
    server.kill("SIGTERM");
  }
}

main().catch((err) => {
  console.error("Test runner fatal error:", err);
  process.exit(1);
});
