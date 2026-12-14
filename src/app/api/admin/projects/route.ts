import { NextResponse } from "next/server";
import crypto from "crypto";
import {
  validateAdminSession,
  unauthorizedResponse,
  verifySameOrigin,
  forbiddenOriginResponse,
  isSafeHttpOrRelativeUrl,
  getClientIp,
} from "@/utils/adminAuth";
import { neonQuery } from "@/utils/neon";
import { logSecurityEvent } from "@/utils/securityLog";

interface ProjectPayload {
  id?: string;
  title?: string;
  category?: string;
  categories?: string[];
  subtitle?: string;
  year?: string;
  image?: string;
  tagline?: string;
  description?: string;
  bg_gradient?: string;
  details?: Record<string, unknown>;
  metrics?: Array<{ label: string; value: string }>;
}

function sanitizeProjectInput(data: Record<string, unknown>): { payload: ProjectPayload; error?: string } {
  const sanitized: ProjectPayload = {};
  if (typeof data.id === "string") sanitized.id = data.id.trim().slice(0, 64);
  if (typeof data.title === "string") sanitized.title = data.title.trim().slice(0, 200);
  if (typeof data.category === "string") sanitized.category = data.category.trim().slice(0, 100);
  if (Array.isArray(data.categories)) {
    sanitized.categories = data.categories
      .filter((c): c is string => typeof c === "string")
      .map((c) => c.trim().slice(0, 50))
      .slice(0, 20);
  }
  if (typeof data.subtitle === "string") sanitized.subtitle = data.subtitle.trim().slice(0, 200);
  if (typeof data.year === "string") sanitized.year = data.year.trim().slice(0, 20);

  if (typeof data.image === "string") {
    if (!isSafeHttpOrRelativeUrl(data.image)) {
      return { payload: sanitized, error: "Invalid image URL scheme" };
    }
    sanitized.image = data.image.trim().slice(0, 1000);
  }

  if (typeof data.tagline === "string") sanitized.tagline = data.tagline.trim().slice(0, 500);
  if (typeof data.description === "string") sanitized.description = data.description.trim().slice(0, 4000);
  if (typeof data.bg_gradient === "string") sanitized.bg_gradient = data.bg_gradient.trim().slice(0, 200);

  if (data.details && typeof data.details === "object" && !Array.isArray(data.details)) {
    const raw = data.details as Record<string, unknown>;
    const cleanDetails: Record<string, unknown> = {};
    if (typeof raw.client === "string") cleanDetails.client = raw.client.trim().slice(0, 200);
    if (typeof raw.timeline === "string") cleanDetails.timeline = raw.timeline.trim().slice(0, 100);
    if (typeof raw.role === "string") cleanDetails.role = raw.role.trim().slice(0, 200);
    if (typeof raw.engine === "string") cleanDetails.engine = raw.engine.trim().slice(0, 200);

    if (raw.videoUrl === null || raw.videoUrl === "") {
      cleanDetails.videoUrl = null;
    } else if (typeof raw.videoUrl === "string") {
      if (!isSafeHttpOrRelativeUrl(raw.videoUrl)) {
        return { payload: sanitized, error: "Invalid videoUrl scheme" };
      }
      cleanDetails.videoUrl = raw.videoUrl.trim().slice(0, 1000);
    }

    if (raw.liveUrl === null || raw.liveUrl === "") {
      cleanDetails.liveUrl = null;
    } else if (typeof raw.liveUrl === "string") {
      if (!isSafeHttpOrRelativeUrl(raw.liveUrl)) {
        return { payload: sanitized, error: "Invalid liveUrl scheme" };
      }
      cleanDetails.liveUrl = raw.liveUrl.trim().slice(0, 1000);
    }

    if (Array.isArray(raw.images)) {
      const safeImages: string[] = [];
      for (const img of raw.images.slice(0, 30)) {
        if (typeof img === "string") {
          if (!isSafeHttpOrRelativeUrl(img)) {
            return { payload: sanitized, error: "Invalid gallery image URL scheme" };
          }
          if (img.trim()) safeImages.push(img.trim().slice(0, 1000));
        }
      }
      cleanDetails.images = safeImages;
    } else {
      cleanDetails.images = [];
    }

    sanitized.details = cleanDetails;
  }

  if (Array.isArray(data.metrics)) {
    sanitized.metrics = data.metrics
      .filter(
        (m): m is { label: string; value: string } =>
          Boolean(
            m &&
              typeof m === "object" &&
              "label" in m &&
              "value" in m &&
              typeof (m as { label: unknown }).label === "string" &&
              typeof (m as { value: unknown }).value === "string"
          )
      )
      .slice(0, 10)
      .map((m) => ({
        label: m.label.trim().slice(0, 80),
        value: m.value.trim().slice(0, 120),
      }));
  }

  return { payload: sanitized };
}

// GET: List all projects (admin)
export async function GET(request: Request) {
  const ip = getClientIp(request);
  if (!(await validateAdminSession())) {
    logSecurityEvent({ event: "unauthorized_access", ip, route: "/api/admin/projects", method: "GET" });
    return unauthorizedResponse();
  }

  try {
    const data = await neonQuery("SELECT * FROM public.projects ORDER BY id ASC");
    return NextResponse.json({ data });
  } catch (error) {
    logSecurityEvent({
      event: "api_error",
      ip,
      route: "/api/admin/projects",
      method: "GET",
      detail: error instanceof Error ? error.message : "unknown",
    });
    return NextResponse.json({ error: "Failed to fetch projects" }, { status: 500 });
  }
}

// POST: Add a new project OR reorder existing projects
export async function POST(request: Request) {
  const ip = getClientIp(request);
  if (!verifySameOrigin(request)) {
    logSecurityEvent({ event: "csrf_origin_mismatch", ip, route: "/api/admin/projects", method: "POST" });
    return forbiddenOriginResponse();
  }
  if (!(await validateAdminSession())) {
    logSecurityEvent({ event: "unauthorized_access", ip, route: "/api/admin/projects", method: "POST" });
    return unauthorizedResponse();
  }

  try {
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
    }

    // Reorder action
    if (body.action === "reorder") {
      const p_ids = Array.isArray(body.ids) ? body.ids : Array.isArray(body.p_ids) ? body.p_ids : [];
      if (!p_ids.length || p_ids.length > 200 || !p_ids.every((id: unknown) => typeof id === "string" && id.trim().length > 0)) {
        return NextResponse.json({ error: "Invalid or empty project IDs list for reordering" }, { status: 400 });
      }

      await neonQuery("SELECT public.reorder_projects($1::text[])", [p_ids]);
      logSecurityEvent({ event: "admin_mutation", ip, route: "/api/admin/projects", method: "POST", detail: "reorder_projects" });
      return NextResponse.json({ success: true });
    }

    if (!body.title || typeof body.title !== "string" || !body.title.trim()) {
      return NextResponse.json({ error: "Title is required and must be a non-empty string" }, { status: 400 });
    }
    if (!body.category || typeof body.category !== "string" || !body.category.trim()) {
      return NextResponse.json({ error: "Category is required and must be a non-empty string" }, { status: 400 });
    }

    const { payload: sanitized, error: validationErr } = sanitizeProjectInput(body);
    if (validationErr) {
      return NextResponse.json({ error: validationErr }, { status: 400 });
    }

    const id = sanitized.id && sanitized.id.length > 0 ? sanitized.id : crypto.randomUUID();
    const data = await neonQuery(
      `INSERT INTO public.projects
       (id, title, category, categories, subtitle, year, image, tagline, description, bg_gradient, details, metrics)
       VALUES ($1, $2, $3, $4::jsonb, $5, $6, $7, $8, $9, $10, $11::jsonb, $12::jsonb)
       RETURNING *`,
      [
        id,
        sanitized.title,
        sanitized.category,
        JSON.stringify(sanitized.categories || []),
        sanitized.subtitle ?? "",
        sanitized.year ?? "2026",
        sanitized.image ?? "",
        sanitized.tagline ?? "",
        sanitized.description ?? "",
        sanitized.bg_gradient ?? "from-slate-900 via-sky-950 to-[#050507]",
        JSON.stringify(sanitized.details || {}),
        JSON.stringify(sanitized.metrics || []),
      ]
    );

    logSecurityEvent({ event: "admin_mutation", ip, route: "/api/admin/projects", method: "POST", detail: `create_project:${id}` });
    return NextResponse.json({ data: data[0] });
  } catch (error) {
    logSecurityEvent({
      event: "api_error",
      ip,
      route: "/api/admin/projects",
      method: "POST",
      detail: error instanceof Error ? error.message : "unknown",
    });
    return NextResponse.json({ error: "Failed to add project" }, { status: 500 });
  }
}

// PUT: Update a project
export async function PUT(request: Request) {
  const ip = getClientIp(request);
  if (!verifySameOrigin(request)) {
    logSecurityEvent({ event: "csrf_origin_mismatch", ip, route: "/api/admin/projects", method: "PUT" });
    return forbiddenOriginResponse();
  }
  if (!(await validateAdminSession())) {
    logSecurityEvent({ event: "unauthorized_access", ip, route: "/api/admin/projects", method: "PUT" });
    return unauthorizedResponse();
  }

  try {
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object" || !body.id || typeof body.id !== "string") {
      return NextResponse.json({ error: "Missing or invalid project id" }, { status: 400 });
    }

    const { id, ...rawUpdates } = body as Record<string, unknown>;
    const { payload: sanitizedUpdates, error: validationErr } = sanitizeProjectInput(rawUpdates);
    if (validationErr) {
      return NextResponse.json({ error: validationErr }, { status: 400 });
    }

    const setClauses: string[] = [];
    const params: unknown[] = [];

    const pushField = (col: string, val: unknown, cast = "") => {
      params.push(val);
      setClauses.push(`${col} = $${params.length}${cast}`);
    };

    if (sanitizedUpdates.title !== undefined) pushField("title", sanitizedUpdates.title);
    if (sanitizedUpdates.category !== undefined) pushField("category", sanitizedUpdates.category);
    if (sanitizedUpdates.categories !== undefined) pushField("categories", JSON.stringify(sanitizedUpdates.categories), "::jsonb");
    if (sanitizedUpdates.subtitle !== undefined) pushField("subtitle", sanitizedUpdates.subtitle);
    if (sanitizedUpdates.year !== undefined) pushField("year", sanitizedUpdates.year);
    if (sanitizedUpdates.image !== undefined) pushField("image", sanitizedUpdates.image);
    if (sanitizedUpdates.tagline !== undefined) pushField("tagline", sanitizedUpdates.tagline);
    if (sanitizedUpdates.description !== undefined) pushField("description", sanitizedUpdates.description);
    if (sanitizedUpdates.bg_gradient !== undefined) pushField("bg_gradient", sanitizedUpdates.bg_gradient);
    if (sanitizedUpdates.details !== undefined) pushField("details", JSON.stringify(sanitizedUpdates.details), "::jsonb");
    if (sanitizedUpdates.metrics !== undefined) pushField("metrics", JSON.stringify(sanitizedUpdates.metrics), "::jsonb");

    if (setClauses.length === 0) {
      return NextResponse.json({ error: "No valid fields provided for update" }, { status: 400 });
    }

    params.push((id as string).trim());
    const data = await neonQuery(
      `UPDATE public.projects SET ${setClauses.join(", ")} WHERE id = $${params.length} RETURNING *`,
      params
    );

    logSecurityEvent({ event: "admin_mutation", ip, route: "/api/admin/projects", method: "PUT", detail: `update_project:${id}` });
    return NextResponse.json({ data: data[0] });
  } catch (error) {
    logSecurityEvent({
      event: "api_error",
      ip,
      route: "/api/admin/projects",
      method: "PUT",
      detail: error instanceof Error ? error.message : "unknown",
    });
    return NextResponse.json({ error: "Failed to update project" }, { status: 500 });
  }
}

// DELETE: Delete a project
export async function DELETE(request: Request) {
  const ip = getClientIp(request);
  if (!verifySameOrigin(request)) {
    logSecurityEvent({ event: "csrf_origin_mismatch", ip, route: "/api/admin/projects", method: "DELETE" });
    return forbiddenOriginResponse();
  }
  if (!(await validateAdminSession())) {
    logSecurityEvent({ event: "unauthorized_access", ip, route: "/api/admin/projects", method: "DELETE" });
    return unauthorizedResponse();
  }

  try {
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object" || !body.id || typeof body.id !== "string") {
      return NextResponse.json({ error: "Missing or invalid project id" }, { status: 400 });
    }

    await neonQuery("DELETE FROM public.projects WHERE id = $1", [body.id.trim()]);

    logSecurityEvent({ event: "admin_mutation", ip, route: "/api/admin/projects", method: "DELETE", detail: `delete_project:${body.id.trim()}` });
    return NextResponse.json({ success: true });
  } catch (error) {
    logSecurityEvent({
      event: "api_error",
      ip,
      route: "/api/admin/projects",
      method: "DELETE",
      detail: error instanceof Error ? error.message : "unknown",
    });
    return NextResponse.json({ error: "Failed to delete project" }, { status: 500 });
  }
}
