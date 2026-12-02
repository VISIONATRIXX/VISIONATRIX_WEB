import { NextResponse } from "next/server";
import {
  validateAdminSession,
  unauthorizedResponse,
  verifySameOrigin,
  forbiddenOriginResponse,
  getClientIp,
} from "@/utils/adminAuth";
import { getSupabaseAdmin } from "@/utils/supabaseServer";
import { logSecurityEvent } from "@/utils/securityLog";

interface ServicePayload {
  title?: string;
  description?: string;
  icon_name?: string;
  hud_title?: string;
  hud_items?: Array<{ label: string; value: string }>;
  bullets?: string[];
  tools?: string[];
  canvas_type?: string;
}

function sanitizeServiceInput(data: Record<string, unknown>): ServicePayload {
  const sanitized: ServicePayload = {};
  if (typeof data.title === "string") sanitized.title = data.title.trim().slice(0, 150);
  if (typeof data.description === "string") sanitized.description = data.description.trim().slice(0, 2000);
  if (typeof data.icon_name === "string") sanitized.icon_name = data.icon_name.trim().slice(0, 50);
  if (typeof data.hud_title === "string") sanitized.hud_title = data.hud_title.trim().slice(0, 150);
  if (typeof data.canvas_type === "string") sanitized.canvas_type = data.canvas_type.trim().slice(0, 50);
  if (Array.isArray(data.bullets)) {
    sanitized.bullets = data.bullets
      .filter((b): b is string => typeof b === "string")
      .map((b) => b.trim().slice(0, 300))
      .slice(0, 15);
  }
  if (Array.isArray(data.tools)) {
    sanitized.tools = data.tools
      .filter((t): t is string => typeof t === "string")
      .map((t) => t.trim().slice(0, 80))
      .slice(0, 20);
  }
  if (Array.isArray(data.hud_items)) {
    sanitized.hud_items = data.hud_items
      .filter(
        (item): item is { label: string; value: string } =>
          Boolean(
            item &&
              typeof item === "object" &&
              "label" in item &&
              "value" in item &&
              typeof (item as { label: unknown }).label === "string" &&
              typeof (item as { value: unknown }).value === "string"
          )
      )
      .slice(0, 10)
      .map((item) => ({
        label: item.label.trim().slice(0, 80),
        value: item.value.trim().slice(0, 120),
      }));
  }
  return sanitized;
}

// PUT: Update a service
export async function PUT(request: Request) {
  const ip = getClientIp(request);
  if (!verifySameOrigin(request)) {
    logSecurityEvent({ event: "csrf_origin_mismatch", ip, route: "/api/admin/services", method: "PUT" });
    return forbiddenOriginResponse();
  }
  if (!(await validateAdminSession())) {
    logSecurityEvent({ event: "unauthorized_access", ip, route: "/api/admin/services", method: "PUT" });
    return unauthorizedResponse();
  }

  try {
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object" || !body.id || typeof body.id !== "string") {
      return NextResponse.json({ error: "Missing or invalid service id" }, { status: 400 });
    }

    const { id, ...rawUpdates } = body as Record<string, unknown>;
    const sanitizedUpdates = sanitizeServiceInput(rawUpdates);

    const { data, error } = await getSupabaseAdmin()
      .from("services")
      .update(sanitizedUpdates)
      .eq("id", (id as string).trim())
      .select();

    if (error) throw error;
    logSecurityEvent({ event: "admin_mutation", ip, route: "/api/admin/services", method: "PUT", detail: `update_service:${id}` });
    return NextResponse.json({ data: data?.[0] });
  } catch (error) {
    logSecurityEvent({
      event: "api_error",
      ip,
      route: "/api/admin/services",
      method: "PUT",
      detail: error instanceof Error ? error.message : "unknown",
    });
    return NextResponse.json({ error: "Failed to update service" }, { status: 500 });
  }
}
