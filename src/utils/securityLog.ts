export type SecurityEventType =
  | "auth_success"
  | "auth_failure"
  | "auth_rate_limited"
  | "session_revoked"
  | "unauthorized_access"
  | "csrf_origin_mismatch"
  | "ssrf_blocked"
  | "proxy_blocked"
  | "admin_mutation"
  | "upload_presign"
  | "proposal_submitted"
  | "api_error";

interface SecurityLogPayload {
  event: SecurityEventType;
  ip?: string;
  route?: string;
  method?: string;
  detail?: string;
}

/**
 * Emits structured server-side security audit logs without ever recording secrets or PII.
 */
export function logSecurityEvent(payload: SecurityLogPayload) {
  const entry = {
    ts: new Date().toISOString(),
    level: "SECURITY",
    event: payload.event,
    route: payload.route || "unknown",
    method: payload.method || "UNKNOWN",
    ip: payload.ip || "unknown",
    detail: payload.detail || "",
  };

  if (
    payload.event === "auth_failure" ||
    payload.event === "auth_rate_limited" ||
    payload.event === "unauthorized_access" ||
    payload.event === "csrf_origin_mismatch" ||
    payload.event === "ssrf_blocked" ||
    payload.event === "proxy_blocked"
  ) {
    console.warn(JSON.stringify(entry));
  } else {
    console.info(JSON.stringify(entry));
  }
}
