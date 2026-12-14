import { NextResponse } from "next/server";
import net from "net";
import { getNeonSql } from "@/utils/neon";
import { checkRateLimit, getClientIp } from "@/utils/rateLimiter";
import { logSecurityEvent } from "@/utils/securityLog";

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function isPrivateHost(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, "");

  if (
    !host ||
    host === "localhost" ||
    host === "127.0.0.1" ||
    host === "::1" ||
    host === "::" ||
    host === "0.0.0.0" ||
    host.endsWith(".local") ||
    host.endsWith(".internal") ||
    host.endsWith(".localhost")
  ) {
    return true;
  }

  // Block IPv6 private / link-local / unique-local / IPv4-mapped ranges
  if (net.isIPv6(host)) {
    if (
      host === "::1" ||
      host.startsWith("fe80:") ||
      host.startsWith("fc") ||
      host.startsWith("fd") ||
      host.startsWith("::ffff:")
    ) {
      return true;
    }
    return false;
  }

  // Block obfuscated single-integer / hex / octal hostnames without dots
  if (!host.includes(".")) {
    return true;
  }

  // IPv4 range check
  const ipv4Match = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4Match) {
    const [, a, b] = ipv4Match.map(Number);
    if (a === 127) return true; // Loopback
    if (a === 10) return true; // Private
    if (a === 169 && b === 254) return true; // Link-local / Cloud Metadata
    if (a === 192 && b === 168) return true; // Private
    if (a === 172 && b >= 16 && b <= 31) return true; // Private
    if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT
    if (a === 0) return true;
  }

  return false;
}

/**
 * Verifies the requested hostname matches a liveUrl registered in the projects database.
 * Prevents open-proxy abuse and third-party XSS injection.
 */
async function isRegisteredProjectHost(hostname: string): Promise<boolean> {
  const targetHost = hostname.toLowerCase();
  try {
    const sql = getNeonSql();
    const data = (await sql.query("SELECT details FROM public.projects")) as Array<{
      details?: { liveUrl?: string | null } | null;
    }>;

    if (!data) return false;

    for (const row of data) {
      const liveUrl = (row?.details as { liveUrl?: string | null } | null)?.liveUrl;
      if (typeof liveUrl === "string" && liveUrl.trim()) {
        try {
          const normalized = liveUrl.startsWith("http") ? liveUrl : `https://${liveUrl}`;
          const registeredHost = new URL(normalized).hostname.toLowerCase();
          if (
            targetHost === registeredHost ||
            targetHost === registeredHost.replace(/^www\./, "") ||
            `www.${targetHost}` === registeredHost
          ) {
            return true;
          }
        } catch {
          // Ignore malformed DB entry
        }
      }
    }
    return false;
  } catch {
    return false;
  }
}

export async function GET(request: Request) {
  const ip = getClientIp(request);
  const rateCheck = checkRateLimit(`proxy:${ip}`, 60, 60 * 1000);
  if (!rateCheck.allowed) {
    return new NextResponse("Too many requests", { status: 429 });
  }

  const { searchParams } = new URL(request.url);
  const targetUrl = searchParams.get("url");
  const mode = searchParams.get("mode");

  if (!targetUrl || targetUrl.length > 1000) {
    return new NextResponse("Missing or invalid url parameter", { status: 400 });
  }

  try {
    const parsed = new URL(targetUrl);

    if (parsed.protocol !== "https:") {
      return new NextResponse("Forbidden: Only HTTPS URLs are permitted", { status: 400 });
    }

    if (isPrivateHost(parsed.hostname)) {
      logSecurityEvent({ event: "ssrf_blocked", ip, route: "/api/proxy", method: "GET", detail: parsed.hostname });
      return new NextResponse("Forbidden: Access to internal or private addresses is blocked", { status: 403 });
    }

    const allowedHost = await isRegisteredProjectHost(parsed.hostname);
    if (!allowedHost) {
      logSecurityEvent({ event: "proxy_blocked", ip, route: "/api/proxy", method: "GET", detail: `unregistered_host:${parsed.hostname}` });
      return new NextResponse("Forbidden: Target domain is not an authorized portfolio deployment", { status: 403 });
    }

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 6000);

    // Fast embeddability check for SafariSandboxModal
    if (mode === "check") {
      try {
        const headRes = await fetch(parsed.toString(), {
          method: "HEAD",
          headers: {
            "User-Agent":
              "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
          },
          redirect: "manual",
          cache: "no-store",
          signal: controller.signal,
        });
        clearTimeout(timeoutId);

        const xfo = (headRes.headers.get("x-frame-options") || "").toLowerCase();
        const csp = (headRes.headers.get("content-security-policy") || "").toLowerCase();
        const faMatch = csp.match(/frame-ancestors\s+([^;]+)/);
        const faValue = faMatch ? faMatch[1].trim() : "";

        const blockedByXfo = xfo.includes("deny") || xfo.includes("sameorigin");
        const blockedByCsp = Boolean(
          faValue && (faValue.includes("'none'") || faValue === "'self'" || !faValue.includes("*"))
        );

        return NextResponse.json({
          embeddable: headRes.ok && !blockedByXfo && !blockedByCsp,
          status: headRes.status,
        });
      } catch {
        clearTimeout(timeoutId);
        return NextResponse.json({ embeddable: false, status: 0 });
      }
    }

    // Fetch without blindly following redirects to internal hosts
    let currentUrl = parsed.toString();
    let response = await fetch(currentUrl, {
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
        Accept:
          "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8",
        "Accept-Language": "en-US,en;q=0.5",
      },
      redirect: "manual",
      cache: "no-store",
      signal: controller.signal,
    });

    // Validate single hop redirect if 3xx
    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get("location");
      if (location) {
        const redirectParsed = new URL(location, currentUrl);
        if (
          redirectParsed.protocol !== "https:" ||
          isPrivateHost(redirectParsed.hostname) ||
          !(await isRegisteredProjectHost(redirectParsed.hostname))
        ) {
          clearTimeout(timeoutId);
          logSecurityEvent({ event: "ssrf_blocked", ip, route: "/api/proxy", method: "GET", detail: `redirect_blocked:${redirectParsed.hostname}` });
          return new NextResponse("Forbidden: Redirect target blocked", { status: 403 });
        }
        currentUrl = redirectParsed.toString();
        response = await fetch(currentUrl, {
          headers: {
            "User-Agent":
              "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
          },
          redirect: "manual",
          cache: "no-store",
          signal: controller.signal,
        });
      }
    }

    clearTimeout(timeoutId);

    const contentType = response.headers.get("content-type") || "";

    if (contentType.includes("text/html")) {
      let html = await response.text();
      const safeBaseHref = escapeHtml(currentUrl);
      const baseTag = `<base href="${safeBaseHref}">`;
      if (html.includes("<head>")) {
        html = html.replace("<head>", `<head>${baseTag}`);
      } else if (html.includes("<HEAD>")) {
        html = html.replace("<HEAD>", `<HEAD>${baseTag}`);
      } else {
        html = `${baseTag}${html}`;
      }

      return new NextResponse(html, {
        status: 200,
        headers: {
          "Content-Type": "text/html; charset=utf-8",
          // Sandbox without allow-same-origin isolates proxied HTML into an opaque origin so it cannot access cookies or /api/admin/*
          "Content-Security-Policy": "sandbox allow-scripts allow-forms allow-popups",
          "X-Content-Type-Options": "nosniff",
          "X-Frame-Options": "SAMEORIGIN",
        },
      });
    }

    const body = await response.arrayBuffer();
    return new NextResponse(body, {
      status: response.status,
      headers: {
        "Content-Type": contentType || "application/octet-stream",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    const safeUrl = escapeHtml(targetUrl);
    return new NextResponse(
      `<!DOCTYPE html>
<html>
  <head>
    <meta charset="utf-8" />
    <title>Live Preview</title>
    <style>
      body {
        background-color: #08080c;
        color: #f8fafc;
        font-family: system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
        display: flex;
        align-items: center;
        justify-content: center;
        height: 100vh;
        margin: 0;
        text-align: center;
      }
      .card {
        background: #111118;
        border: 1px solid rgba(197, 168, 128, 0.25);
        padding: 40px 30px;
        border-radius: 20px;
        max-width: 420px;
        box-shadow: 0 20px 50px rgba(0,0,0,0.8);
      }
      h3 { color: #c5a880; font-size: 20px; letter-spacing: 0.1em; margin-top: 0; }
      p { color: #94a3b8; font-size: 14px; line-height: 1.6; margin: 15px 0 25px; }
      a {
        display: inline-block;
        background: linear-gradient(135deg, #c5a880 0%, #e2cbb0 100%);
        color: #0b0b0f;
        font-weight: 700;
        font-size: 13px;
        letter-spacing: 0.15em;
        padding: 12px 26px;
        border-radius: 8px;
        text-decoration: none;
      }
    </style>
  </head>
  <body>
    <div class="card">
      <h3>LIVE PORTAL PREVIEW</h3>
      <p>This application enforces strict direct security headers. Open the live deployment directly in a new browser tab.</p>
      <a href="${safeUrl}" target="_blank" rel="noopener noreferrer">LAUNCH LIVE SITE ↗</a>
    </div>
  </body>
</html>`,
      {
        status: 200,
        headers: {
          "Content-Type": "text/html; charset=utf-8",
          "Content-Security-Policy": "sandbox allow-popups",
          "X-Content-Type-Options": "nosniff",
        },
      }
    );
  }
}
