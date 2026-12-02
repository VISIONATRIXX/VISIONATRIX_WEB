import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import crypto from "crypto";
import {
  SESSION_COOKIE_NAME,
  SESSION_MAX_AGE_SECONDS,
  createSignedToken,
  verifySignedToken,
  revokeSignedToken,
  getAdminPasscode,
  verifySameOrigin,
  forbiddenOriginResponse,
  RATE_LIMIT_COOKIE_NAME,
  RATE_LIMIT_MAX_ATTEMPTS,
  RATE_LIMIT_WINDOW_MS,
  createRateLimitToken,
  consumeRateLimitToken,
  getClientIp,
  checkRateLimit,
} from "@/utils/adminAuth";
import { logSecurityEvent } from "@/utils/securityLog";

function timingSafeCompare(a: string, b: string): boolean {
  if (typeof a !== "string" || typeof b !== "string") return false;
  const hashA = crypto.createHash("sha256").update(a).digest();
  const hashB = crypto.createHash("sha256").update(b).digest();
  const lengthsMatch = a.length === b.length;
  const hashesMatch = crypto.timingSafeEqual(hashA, hashB);
  return lengthsMatch && hashesMatch;
}

// POST: Login with passcode
export async function POST(request: Request) {
  const ip = getClientIp(request);

  if (!verifySameOrigin(request)) {
    logSecurityEvent({ event: "csrf_origin_mismatch", ip, route: "/api/admin/verify", method: "POST" });
    return forbiddenOriginResponse();
  }

  try {
    // 1. Server-side IP rate limit (cannot be bypassed by dropping cookies)
    const serverRateCheck = checkRateLimit(
      `admin_auth:${ip}`,
      RATE_LIMIT_MAX_ATTEMPTS,
      RATE_LIMIT_WINDOW_MS
    );
    if (!serverRateCheck.allowed) {
      const retryAfter = Math.ceil(serverRateCheck.retryAfterMs / 1000);
      logSecurityEvent({ event: "auth_rate_limited", ip, route: "/api/admin/verify", method: "POST", detail: "server_ip_limit" });
      return NextResponse.json(
        { success: false, error: `TOO MANY ATTEMPTS — TRY AGAIN IN ${retryAfter}s` },
        { status: 429, headers: { "Retry-After": String(retryAfter) } }
      );
    }

    // 2. Signed cookie rate limit defense-in-depth
    const cookieStore = await cookies();
    const rateLimitCookie = cookieStore.get(RATE_LIMIT_COOKIE_NAME)?.value;
    const rateLimitResult = consumeRateLimitToken(
      rateLimitCookie,
      ip,
      RATE_LIMIT_MAX_ATTEMPTS,
      RATE_LIMIT_WINDOW_MS
    );

    if (!rateLimitResult.allowed) {
      const retryAfter = Math.ceil(rateLimitResult.retryAfterMs / 1000);
      logSecurityEvent({ event: "auth_rate_limited", ip, route: "/api/admin/verify", method: "POST", detail: "cookie_limit" });
      return NextResponse.json(
        { success: false, error: `TOO MANY ATTEMPTS — TRY AGAIN IN ${retryAfter}s` },
        { status: 429, headers: { "Retry-After": String(retryAfter) } }
      );
    }

    const body = await request.json().catch(() => ({}));
    const passcode = typeof body?.passcode === "string" ? body.passcode.trim() : "";

    if (!passcode || passcode.length > 128) {
      return NextResponse.json(
        { success: false, error: "SECURITY PASSCODE IS REQUIRED" },
        { status: 400 }
      );
    }

    const secretPasscode = getAdminPasscode();

    const isHttps =
      request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim() === "https" ||
      request.url.startsWith("https://");
    const useSecureCookie = process.env.NODE_ENV === "production" && isHttps;

    if (timingSafeCompare(passcode, secretPasscode)) {
      const response = NextResponse.json({ success: true });

      const expiresAt = Date.now() + SESSION_MAX_AGE_SECONDS * 1000;
      const sessionToken = createSignedToken(expiresAt);

      response.cookies.set(SESSION_COOKIE_NAME, sessionToken, {
        httpOnly: true,
        secure: useSecureCookie,
        sameSite: "lax",
        maxAge: SESSION_MAX_AGE_SECONDS,
        path: "/",
      });

      response.cookies.delete(RATE_LIMIT_COOKIE_NAME);
      logSecurityEvent({ event: "auth_success", ip, route: "/api/admin/verify", method: "POST" });

      return response;
    } else {
      const newRateLimitToken = createRateLimitToken(ip, rateLimitResult.count, rateLimitResult.resetAt);

      const response = NextResponse.json(
        { success: false, error: "INCORRECT SECURITY PASSCODE" },
        { status: 401 }
      );

      response.cookies.set(RATE_LIMIT_COOKIE_NAME, newRateLimitToken, {
        httpOnly: true,
        secure: useSecureCookie,
        sameSite: "lax",
        maxAge: Math.ceil(RATE_LIMIT_WINDOW_MS / 1000),
        path: "/",
      });

      logSecurityEvent({ event: "auth_failure", ip, route: "/api/admin/verify", method: "POST" });
      return response;
    }
  } catch (error) {
    logSecurityEvent({
      event: "api_error",
      ip,
      route: "/api/admin/verify",
      method: "POST",
      detail: error instanceof Error ? error.message : "unknown",
    });
    return NextResponse.json(
      { success: false, error: "Server error during verification" },
      { status: 500 }
    );
  }
}

// GET: Validate existing session cookie
export async function GET() {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;

    if (verifySignedToken(token)) {
      return NextResponse.json({ authenticated: true });
    }

    return NextResponse.json({ authenticated: false }, { status: 401 });
  } catch {
    return NextResponse.json({ authenticated: false }, { status: 500 });
  }
}

// DELETE: Logout — revoke token and destroy session cookie
export async function DELETE(request: Request) {
  const ip = getClientIp(request);

  if (!verifySameOrigin(request)) {
    logSecurityEvent({ event: "csrf_origin_mismatch", ip, route: "/api/admin/verify", method: "DELETE" });
    return forbiddenOriginResponse();
  }

  try {
    const cookieStore = await cookies();
    const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
    revokeSignedToken(token);
    cookieStore.delete(SESSION_COOKIE_NAME);
    logSecurityEvent({ event: "session_revoked", ip, route: "/api/admin/verify", method: "DELETE" });
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ success: false }, { status: 500 });
  }
}
