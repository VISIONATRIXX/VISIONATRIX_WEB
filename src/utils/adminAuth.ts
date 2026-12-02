import { cookies } from "next/headers";
import crypto from "crypto";

export const SESSION_COOKIE_NAME = "vx_admin_session";
export const SESSION_MAX_AGE_SECONDS = 4 * 60 * 60; // 4 hours

// Rate limiting configuration
export const RATE_LIMIT_COOKIE_NAME = "vx_admin_ratelimit";
export const RATE_LIMIT_MAX_ATTEMPTS = 5;
export const RATE_LIMIT_WINDOW_MS = 60 * 1000; // 1 minute

// In-memory revoked token IDs (jti -> expiresAt) for immediate logout invalidation
const revokedTokens = new Map<string, number>();

function cleanupRevokedTokens() {
  const now = Date.now();
  for (const [jti, exp] of revokedTokens.entries()) {
    if (now > exp) {
      revokedTokens.delete(jti);
    }
  }
}

export function getAdminPasscode(): string {
  const passcode = process.env.ADMIN_PASSCODE?.trim();
  if (!passcode) {
    throw new Error("CRITICAL: ADMIN_PASSCODE environment variable is not configured.");
  }
  return passcode;
}

function getSessionSigningKey(): string {
  const explicitSecret = process.env.ADMIN_SESSION_SECRET?.trim();
  if (explicitSecret) {
    return explicitSecret;
  }
  // Domain-separated key derivation from ADMIN_PASSCODE so the raw passcode is never used as HMAC key
  return crypto
    .createHash("sha256")
    .update(`visionatrix:session:v2:${getAdminPasscode()}`)
    .digest("hex");
}

function getRateLimitSigningKey(): string {
  return crypto
    .createHash("sha256")
    .update(`visionatrix:ratelimit:v2:${getSessionSigningKey()}`)
    .digest("hex");
}

/**
 * Creates an HMAC signed session token containing issuedAt, expiresAt, and a unique jti.
 */
export function createSignedToken(expiresAt: number): string {
  const issuedAt = Date.now();
  const jti = crypto.randomUUID();
  const payload = `${issuedAt}.${expiresAt}.${jti}`;
  const hmac = crypto.createHmac("sha256", getSessionSigningKey()).update(payload).digest("hex");
  return `${payload}.${hmac}`;
}

/**
 * Verifies if a session token is valid, unexpired, and not revoked.
 */
export function verifySignedToken(token?: string): boolean {
  if (!token || typeof token !== "string") return false;
  const parts = token.split(".");
  if (parts.length !== 4) return false;

  const [issuedAtStr, expiresAtStr, jti, signature] = parts;
  const issuedAt = Number(issuedAtStr);
  const expiresAt = Number(expiresAtStr);
  const now = Date.now();

  if (!jti || isNaN(issuedAt) || isNaN(expiresAt)) return false;
  if (issuedAt > now + 5000) return false;
  if (now > expiresAt) return false;
  if (expiresAt - issuedAt > SESSION_MAX_AGE_SECONDS * 1000 + 5000) return false;

  cleanupRevokedTokens();
  if (revokedTokens.has(jti)) return false;

  try {
    const payload = `${issuedAtStr}.${expiresAtStr}.${jti}`;
    const expectedHmac = crypto
      .createHmac("sha256", getSessionSigningKey())
      .update(payload)
      .digest("hex");

    if (signature.length !== expectedHmac.length) return false;
    return crypto.timingSafeEqual(Buffer.from(signature, "utf8"), Buffer.from(expectedHmac, "utf8"));
  } catch {
    return false;
  }
}

/**
 * Revokes an active session token immediately upon logout.
 */
export function revokeSignedToken(token?: string): void {
  if (!token || typeof token !== "string") return;
  const parts = token.split(".");
  if (parts.length !== 4) return;
  const [, expiresAtStr, jti] = parts;
  const expiresAt = Number(expiresAtStr);
  if (jti && !isNaN(expiresAt)) {
    revokedTokens.set(jti, expiresAt);
  }
}

/**
 * Creates a signed rate limit token.
 * Payload: `${ip}:${count}:${resetAt}`
 */
export function createRateLimitToken(ip: string, count: number, resetAt: number): string {
  const payload = `${ip}:${count}:${resetAt}`;
  const hmac = crypto.createHmac("sha256", getRateLimitSigningKey()).update(payload).digest("hex");
  return `${payload}.${hmac}`;
}

/**
 * Verifies a rate limit token and returns parsed data if valid.
 */
export function verifyRateLimitToken(token?: string): { ip: string; count: number; resetAt: number } | null {
  if (!token || typeof token !== "string") return null;
  const dotIdx = token.lastIndexOf(".");
  if (dotIdx === -1) return null;

  const payload = token.substring(0, dotIdx);
  const signature = token.substring(dotIdx + 1);

  const parts = payload.split(":");
  if (parts.length !== 3) return null;

  const [ip, countStr, resetAtStr] = parts;
  const count = Number(countStr);
  const resetAt = Number(resetAtStr);

  if (isNaN(count) || isNaN(resetAt)) return null;

  try {
    const expectedHmac = crypto
      .createHmac("sha256", getRateLimitSigningKey())
      .update(payload)
      .digest("hex");

    if (signature.length !== expectedHmac.length) return null;
    if (!crypto.timingSafeEqual(Buffer.from(signature, "utf8"), Buffer.from(expectedHmac, "utf8"))) return null;

    return { ip, count, resetAt };
  } catch {
    return null;
  }
}

/**
 * Consumes a rate limit attempt, returning new state.
 */
export function consumeRateLimitToken(
  token: string | undefined,
  ip: string,
  maxAttempts: number,
  windowMs: number
): { allowed: boolean; count: number; resetAt: number; retryAfterMs: number } {
  const now = Date.now();
  const parsed = verifyRateLimitToken(token);

  if (!parsed || parsed.ip !== ip || now > parsed.resetAt) {
    return { allowed: true, count: 1, resetAt: now + windowMs, retryAfterMs: 0 };
  }

  if (parsed.count >= maxAttempts) {
    return {
      allowed: false,
      count: parsed.count,
      resetAt: parsed.resetAt,
      retryAfterMs: Math.max(0, parsed.resetAt - now),
    };
  }

  return { allowed: true, count: parsed.count + 1, resetAt: parsed.resetAt, retryAfterMs: 0 };
}

/**
 * Validates the admin session cookie from the incoming request headers.
 */
export async function validateAdminSession(): Promise<boolean> {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
    return verifySignedToken(token);
  } catch {
    return false;
  }
}

/**
 * CSRF defense-in-depth: verifies Origin/Referer matches Host for state-changing requests.
 */
export function verifySameOrigin(request: Request): boolean {
  const host = request.headers.get("x-forwarded-host") || request.headers.get("host");
  if (!host) return true; // Non-HTTP test harness calls without host header

  const origin = request.headers.get("origin");
  if (origin) {
    try {
      const originHost = new URL(origin).host;
      return originHost === host;
    } catch {
      return false;
    }
  }

  const referer = request.headers.get("referer");
  if (referer) {
    try {
      const refererHost = new URL(referer).host;
      return refererHost === host;
    } catch {
      return false;
    }
  }

  return true;
}

/**
 * Validates that a URL is safe for href/src (blocks javascript:, data:text/html, vbscript:, etc.).
 */
export function isSafeHttpOrRelativeUrl(url: unknown): url is string {
  if (typeof url !== "string") return false;
  const trimmed = url.trim();
  if (!trimmed) return true;
  if (trimmed.startsWith("/") && !trimmed.startsWith("//")) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

/**
 * Returns a 401 JSON response for unauthorized requests.
 */
export function unauthorizedResponse() {
  return Response.json(
    { error: "Unauthorized — valid admin session required" },
    { status: 401 }
  );
}

/**
 * Returns a 403 JSON response for cross-origin CSRF rejections.
 */
export function forbiddenOriginResponse() {
  return Response.json(
    { error: "Forbidden — cross-origin request rejected" },
    { status: 403 }
  );
}

export { getClientIp, checkRateLimit } from "@/utils/rateLimiter";
