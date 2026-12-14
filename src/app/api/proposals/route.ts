import { NextResponse } from "next/server";
import { checkRateLimit, getClientIp } from "@/utils/rateLimiter";
import { neonQuery } from "@/utils/neon";
import { verifySameOrigin, forbiddenOriginResponse } from "@/utils/adminAuth";
import { logSecurityEvent } from "@/utils/securityLog";

const EMAIL_REGEX = /^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i;

export async function POST(request: Request) {
  const ip = getClientIp(request);

  if (!verifySameOrigin(request)) {
    logSecurityEvent({ event: "csrf_origin_mismatch", ip, route: "/api/proposals", method: "POST" });
    return forbiddenOriginResponse();
  }

  try {
    // Rate limit: 5 proposal submissions per minute per IP
    const rateCheck = checkRateLimit(`proposal:${ip}`, 5, 60 * 1000);
    if (!rateCheck.allowed) {
      logSecurityEvent({ event: "auth_rate_limited", ip, route: "/api/proposals", method: "POST" });
      return NextResponse.json(
        { error: "Too many proposal submissions. Please wait a minute before submitting again." },
        { status: 429 }
      );
    }

    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json({ error: "Invalid request payload." }, { status: 400 });
    }

    const { fullName, email, organization, service, details, budget, fileName } = body as Record<string, unknown>;

    if (!fullName || typeof fullName !== "string" || !fullName.trim()) {
      return NextResponse.json({ error: "Full name is required." }, { status: 400 });
    }
    if (fullName.trim().length > 100) {
      return NextResponse.json({ error: "Full name exceeds maximum length of 100 characters." }, { status: 400 });
    }

    if (!email || typeof email !== "string" || !EMAIL_REGEX.test(email.trim())) {
      return NextResponse.json({ error: "A valid email address is required." }, { status: 400 });
    }
    if (email.trim().length > 150) {
      return NextResponse.json({ error: "Email address exceeds maximum length of 150 characters." }, { status: 400 });
    }

    if (!service || typeof service !== "string" || !service.trim() || service.trim().length > 100) {
      return NextResponse.json({ error: "Valid service selection is required." }, { status: 400 });
    }

    if (!details || typeof details !== "string" || !details.trim()) {
      return NextResponse.json({ error: "Dossier specifications/details are required." }, { status: 400 });
    }
    if (details.trim().length > 2000) {
      return NextResponse.json({ error: "Details exceed maximum length of 2000 characters." }, { status: 400 });
    }

    if (!budget || typeof budget !== "string" || !budget.trim() || budget.trim().length > 50) {
      return NextResponse.json({ error: "Valid budget specification is required." }, { status: 400 });
    }

    const sanitizedData = {
      full_name: fullName.trim().slice(0, 100),
      email: email.trim().toLowerCase().slice(0, 150),
      organization: typeof organization === "string" && organization.trim() ? organization.trim().slice(0, 100) : null,
      service: service.trim().slice(0, 100),
      details: details.trim().slice(0, 2000),
      budget: budget.trim().slice(0, 50),
      file_name: typeof fileName === "string" && fileName.trim() ? fileName.trim().slice(0, 150) : null,
      status: "Pending",
    };

    const rows = await neonQuery<{ id: string; timestamp: string; status: string }>(
      `INSERT INTO public.proposals
       (full_name, email, organization, service, details, budget, file_name, status)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       RETURNING id, timestamp, status`,
      [
        sanitizedData.full_name,
        sanitizedData.email,
        sanitizedData.organization,
        sanitizedData.service,
        sanitizedData.details,
        sanitizedData.budget,
        sanitizedData.file_name,
        sanitizedData.status,
      ]
    );

    const inserted = rows[0];

    logSecurityEvent({ event: "proposal_submitted", ip, route: "/api/proposals", method: "POST" });

    return NextResponse.json(
      {
        success: true,
        data: inserted
          ? {
              id: inserted.id,
              timestamp: inserted.timestamp,
              status: inserted.status,
              full_name: sanitizedData.full_name,
              email: sanitizedData.email,
              organization: sanitizedData.organization,
              service: sanitizedData.service,
              details: sanitizedData.details,
              budget: sanitizedData.budget,
              file_name: sanitizedData.file_name,
            }
          : null,
      },
      { status: 201 }
    );
  } catch (error) {
    logSecurityEvent({
      event: "api_error",
      ip,
      route: "/api/proposals",
      method: "POST",
      detail: error instanceof Error ? error.message : "unknown",
    });
    return NextResponse.json(
      { error: "Failed to submit proposal. Please try again later." },
      { status: 500 }
    );
  }
}
