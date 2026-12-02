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

const VALID_STATUSES = ["Pending", "In-Review", "Approved", "Archived"] as const;

// GET: List all proposals (admin only — PII)
export async function GET(request: Request) {
  const ip = getClientIp(request);
  if (!(await validateAdminSession())) {
    logSecurityEvent({ event: "unauthorized_access", ip, route: "/api/admin/proposals", method: "GET" });
    return unauthorizedResponse();
  }

  try {
    const { data, error } = await getSupabaseAdmin()
      .from("proposals")
      .select("*")
      .order("timestamp", { ascending: false });

    if (error) throw error;
    return NextResponse.json({ data });
  } catch (error) {
    logSecurityEvent({
      event: "api_error",
      ip,
      route: "/api/admin/proposals",
      method: "GET",
      detail: error instanceof Error ? error.message : "unknown",
    });
    return NextResponse.json({ error: "Failed to fetch proposals" }, { status: 500 });
  }
}

// PATCH: Update proposal status ONLY (mass-assignment hardened)
export async function PATCH(request: Request) {
  const ip = getClientIp(request);
  if (!verifySameOrigin(request)) {
    logSecurityEvent({ event: "csrf_origin_mismatch", ip, route: "/api/admin/proposals", method: "PATCH" });
    return forbiddenOriginResponse();
  }
  if (!(await validateAdminSession())) {
    logSecurityEvent({ event: "unauthorized_access", ip, route: "/api/admin/proposals", method: "PATCH" });
    return unauthorizedResponse();
  }

  try {
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object" || !body.id || typeof body.id !== "string") {
      return NextResponse.json({ error: "Missing or invalid proposal id" }, { status: 400 });
    }

    const status = typeof body.status === "string" ? body.status.trim() : "";
    if (!VALID_STATUSES.includes(status as (typeof VALID_STATUSES)[number])) {
      return NextResponse.json({ error: "Invalid or missing status value" }, { status: 400 });
    }

    const { data, error } = await getSupabaseAdmin()
      .from("proposals")
      .update({ status })
      .eq("id", body.id.trim())
      .select();

    if (error) throw error;
    if (!data || data.length === 0) {
      return NextResponse.json({ error: "Proposal not found" }, { status: 404 });
    }

    logSecurityEvent({ event: "admin_mutation", ip, route: "/api/admin/proposals", method: "PATCH", detail: `proposal:${body.id.trim()}:status=${status}` });
    return NextResponse.json({ data: data[0] });
  } catch (error) {
    logSecurityEvent({
      event: "api_error",
      ip,
      route: "/api/admin/proposals",
      method: "PATCH",
      detail: error instanceof Error ? error.message : "unknown",
    });
    return NextResponse.json({ error: "Failed to update proposal status" }, { status: 500 });
  }
}

// DELETE: Delete a proposal
export async function DELETE(request: Request) {
  const ip = getClientIp(request);
  if (!verifySameOrigin(request)) {
    logSecurityEvent({ event: "csrf_origin_mismatch", ip, route: "/api/admin/proposals", method: "DELETE" });
    return forbiddenOriginResponse();
  }
  if (!(await validateAdminSession())) {
    logSecurityEvent({ event: "unauthorized_access", ip, route: "/api/admin/proposals", method: "DELETE" });
    return unauthorizedResponse();
  }

  try {
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object" || !body.id || typeof body.id !== "string") {
      return NextResponse.json({ error: "Missing or invalid proposal id" }, { status: 400 });
    }

    const { error } = await getSupabaseAdmin()
      .from("proposals")
      .delete()
      .eq("id", body.id.trim());

    if (error) throw error;
    logSecurityEvent({ event: "admin_mutation", ip, route: "/api/admin/proposals", method: "DELETE", detail: `proposal:${body.id.trim()}` });
    return NextResponse.json({ success: true });
  } catch (error) {
    logSecurityEvent({
      event: "api_error",
      ip,
      route: "/api/admin/proposals",
      method: "DELETE",
      detail: error instanceof Error ? error.message : "unknown",
    });
    return NextResponse.json({ error: "Failed to delete proposal" }, { status: 500 });
  }
}
