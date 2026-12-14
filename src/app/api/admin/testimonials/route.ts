import { NextResponse } from "next/server";
import {
  validateAdminSession,
  unauthorizedResponse,
  verifySameOrigin,
  forbiddenOriginResponse,
  getClientIp,
} from "@/utils/adminAuth";
import { neonQuery } from "@/utils/neon";
import { logSecurityEvent } from "@/utils/securityLog";

interface TestimonialPayload {
  quote?: string;
  author?: string;
  role?: string;
  company?: string;
  rating?: number;
  is_active?: boolean;
}

function sanitizeTestimonialInput(data: Record<string, unknown>): TestimonialPayload {
  const sanitized: TestimonialPayload = {};
  if (typeof data.quote === "string") sanitized.quote = data.quote.trim().slice(0, 2000);
  if (typeof data.author === "string") sanitized.author = data.author.trim().slice(0, 120);
  if (typeof data.role === "string") sanitized.role = data.role.trim().slice(0, 120);
  if (typeof data.company === "string") sanitized.company = data.company.trim().slice(0, 150);
  if (typeof data.rating === "number" && data.rating >= 1 && data.rating <= 5) {
    sanitized.rating = Math.round(data.rating);
  }
  if (typeof data.is_active === "boolean") sanitized.is_active = data.is_active;
  return sanitized;
}

// POST: Add a new testimonial
export async function POST(request: Request) {
  const ip = getClientIp(request);
  if (!verifySameOrigin(request)) {
    logSecurityEvent({ event: "csrf_origin_mismatch", ip, route: "/api/admin/testimonials", method: "POST" });
    return forbiddenOriginResponse();
  }
  if (!(await validateAdminSession())) {
    logSecurityEvent({ event: "unauthorized_access", ip, route: "/api/admin/testimonials", method: "POST" });
    return unauthorizedResponse();
  }

  try {
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
    }
    if (!body.quote || typeof body.quote !== "string" || !body.quote.trim()) {
      return NextResponse.json({ error: "Quote is required and must be a non-empty string" }, { status: 400 });
    }
    if (!body.author || typeof body.author !== "string" || !body.author.trim()) {
      return NextResponse.json({ error: "Author is required and must be a non-empty string" }, { status: 400 });
    }

    const sanitized = sanitizeTestimonialInput(body);
    const data = await neonQuery(
      `INSERT INTO public.testimonials (quote, author, role, company, rating, is_active)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING *`,
      [
        sanitized.quote,
        sanitized.author,
        sanitized.role ?? "",
        sanitized.company ?? "",
        sanitized.rating ?? 5,
        sanitized.is_active ?? true,
      ]
    );

    logSecurityEvent({ event: "admin_mutation", ip, route: "/api/admin/testimonials", method: "POST", detail: "create_testimonial" });
    return NextResponse.json({ data: data[0] });
  } catch (error) {
    logSecurityEvent({
      event: "api_error",
      ip,
      route: "/api/admin/testimonials",
      method: "POST",
      detail: error instanceof Error ? error.message : "unknown",
    });
    return NextResponse.json({ error: "Failed to create testimonial" }, { status: 500 });
  }
}

// PUT: Update a testimonial
export async function PUT(request: Request) {
  const ip = getClientIp(request);
  if (!verifySameOrigin(request)) {
    logSecurityEvent({ event: "csrf_origin_mismatch", ip, route: "/api/admin/testimonials", method: "PUT" });
    return forbiddenOriginResponse();
  }
  if (!(await validateAdminSession())) {
    logSecurityEvent({ event: "unauthorized_access", ip, route: "/api/admin/testimonials", method: "PUT" });
    return unauthorizedResponse();
  }

  try {
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object" || !body.id || typeof body.id !== "string") {
      return NextResponse.json({ error: "Missing or invalid testimonial id" }, { status: 400 });
    }

    const { id, ...rawUpdates } = body as Record<string, unknown>;
    const sanitizedUpdates = sanitizeTestimonialInput(rawUpdates);

    const setClauses: string[] = [];
    const params: unknown[] = [];

    const pushField = (col: string, val: unknown) => {
      params.push(val);
      setClauses.push(`${col} = $${params.length}`);
    };

    if (sanitizedUpdates.quote !== undefined) pushField("quote", sanitizedUpdates.quote);
    if (sanitizedUpdates.author !== undefined) pushField("author", sanitizedUpdates.author);
    if (sanitizedUpdates.role !== undefined) pushField("role", sanitizedUpdates.role);
    if (sanitizedUpdates.company !== undefined) pushField("company", sanitizedUpdates.company);
    if (sanitizedUpdates.rating !== undefined) pushField("rating", sanitizedUpdates.rating);
    if (sanitizedUpdates.is_active !== undefined) pushField("is_active", sanitizedUpdates.is_active);

    if (setClauses.length === 0) {
      return NextResponse.json({ error: "No valid fields provided for update" }, { status: 400 });
    }

    params.push((id as string).trim());
    const data = await neonQuery(
      `UPDATE public.testimonials SET ${setClauses.join(", ")} WHERE id = $${params.length} RETURNING *`,
      params
    );

    logSecurityEvent({ event: "admin_mutation", ip, route: "/api/admin/testimonials", method: "PUT", detail: `update_testimonial:${id}` });
    return NextResponse.json({ data: data[0] });
  } catch (error) {
    logSecurityEvent({
      event: "api_error",
      ip,
      route: "/api/admin/testimonials",
      method: "PUT",
      detail: error instanceof Error ? error.message : "unknown",
    });
    return NextResponse.json({ error: "Failed to update testimonial" }, { status: 500 });
  }
}

// DELETE: Delete a testimonial
export async function DELETE(request: Request) {
  const ip = getClientIp(request);
  if (!verifySameOrigin(request)) {
    logSecurityEvent({ event: "csrf_origin_mismatch", ip, route: "/api/admin/testimonials", method: "DELETE" });
    return forbiddenOriginResponse();
  }
  if (!(await validateAdminSession())) {
    logSecurityEvent({ event: "unauthorized_access", ip, route: "/api/admin/testimonials", method: "DELETE" });
    return unauthorizedResponse();
  }

  try {
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object" || !body.id || typeof body.id !== "string") {
      return NextResponse.json({ error: "Missing or invalid testimonial id" }, { status: 400 });
    }

    await neonQuery("DELETE FROM public.testimonials WHERE id = $1", [body.id.trim()]);

    logSecurityEvent({ event: "admin_mutation", ip, route: "/api/admin/testimonials", method: "DELETE", detail: `delete_testimonial:${body.id.trim()}` });
    return NextResponse.json({ success: true });
  } catch (error) {
    logSecurityEvent({
      event: "api_error",
      ip,
      route: "/api/admin/testimonials",
      method: "DELETE",
      detail: error instanceof Error ? error.message : "unknown",
    });
    return NextResponse.json({ error: "Failed to delete testimonial" }, { status: 500 });
  }
}
