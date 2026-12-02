import { NextResponse } from "next/server";
import path from "path";
import { S3Client, PutObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import {
  validateAdminSession,
  unauthorizedResponse,
  verifySameOrigin,
  forbiddenOriginResponse,
} from "@/utils/adminAuth";
import { checkRateLimit, getClientIp } from "@/utils/rateLimiter";
import { logSecurityEvent } from "@/utils/securityLog";

const R2_ACCOUNT_ID = process.env.R2_ACCOUNT_ID;
const R2_ACCESS_KEY_ID = process.env.R2_ACCESS_KEY_ID;
const R2_SECRET_ACCESS_KEY = process.env.R2_SECRET_ACCESS_KEY;
const R2_BUCKET_NAME = process.env.R2_BUCKET_NAME || "visionatrix-web";
const R2_PUBLIC_DOMAIN = process.env.R2_PUBLIC_DOMAIN;

// Strict MIME & extension allowlists (explicitly excludes image/svg+xml to prevent Stored XSS)
const ALLOWED_MIME_TO_EXT: Record<string, string[]> = {
  "image/jpeg": [".jpg", ".jpeg"],
  "image/png": [".png"],
  "image/webp": [".webp"],
  "image/avif": [".avif"],
  "image/gif": [".gif"],
  "video/mp4": [".mp4"],
  "video/webm": [".webm"],
  "video/quicktime": [".mov"],
};

const MAX_FILE_SIZE_BYTES = 500 * 1024 * 1024; // 500MB

const r2Client = new S3Client({
  region: "auto",
  endpoint: `https://${R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
  credentials: {
    accessKeyId: R2_ACCESS_KEY_ID || "",
    secretAccessKey: R2_SECRET_ACCESS_KEY || "",
  },
});

export async function POST(req: Request) {
  const ip = getClientIp(req);

  if (!verifySameOrigin(req)) {
    logSecurityEvent({ event: "csrf_origin_mismatch", ip, route: "/api/upload/presigned", method: "POST" });
    return forbiddenOriginResponse();
  }

  // Require admin authentication first
  if (!(await validateAdminSession())) {
    logSecurityEvent({ event: "unauthorized_access", ip, route: "/api/upload/presigned", method: "POST" });
    return unauthorizedResponse();
  }

  if (!R2_ACCOUNT_ID || !R2_ACCESS_KEY_ID || !R2_SECRET_ACCESS_KEY) {
    logSecurityEvent({ event: "api_error", ip, route: "/api/upload/presigned", method: "POST", detail: "missing_r2_env" });
    return NextResponse.json(
      { error: "Upload storage is not configured on the server." },
      { status: 500 }
    );
  }

  const rateCheck = checkRateLimit(`upload:${ip}`, 20, 60 * 1000);
  if (!rateCheck.allowed) {
    logSecurityEvent({ event: "auth_rate_limited", ip, route: "/api/upload/presigned", method: "POST" });
    return NextResponse.json(
      { error: "Too many upload requests. Please wait a minute." },
      { status: 429 }
    );
  }

  try {
    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
    }

    const { fileName, contentType, fileSize } = body as Record<string, unknown>;

    if (typeof fileName !== "string" || !fileName.trim() || typeof contentType !== "string" || !contentType.trim()) {
      return NextResponse.json(
        { error: "Missing required fileName or contentType parameter." },
        { status: 400 }
      );
    }

    const normalizedMime = contentType.toLowerCase().split(";")[0].trim();
    const allowedExts = ALLOWED_MIME_TO_EXT[normalizedMime];
    if (!allowedExts) {
      return NextResponse.json(
        { error: "Unsupported media type. Permitted: JPEG, PNG, WebP, AVIF, GIF, MP4, WebM, MOV." },
        { status: 400 }
      );
    }

    // Strip any path traversal components and validate extension matches MIME
    const baseName = path.basename(fileName.trim());
    const ext = path.extname(baseName).toLowerCase();
    if (!allowedExts.includes(ext)) {
      return NextResponse.json(
        { error: "File extension does not match the declared content type." },
        { status: 400 }
      );
    }

    // Require valid positive fileSize within MAX_FILE_SIZE_BYTES
    if (typeof fileSize !== "number" || !Number.isFinite(fileSize) || fileSize <= 0 || fileSize > MAX_FILE_SIZE_BYTES) {
      return NextResponse.json(
        { error: `Invalid fileSize. Must be between 1 byte and ${MAX_FILE_SIZE_BYTES / (1024 * 1024)}MB.` },
        { status: 400 }
      );
    }

    const safeBase = baseName.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 100);
    const uniqueFileName = `${Date.now()}_${safeBase}`;
    const key = `uploads/${uniqueFileName}`;

    const command = new PutObjectCommand({
      Bucket: R2_BUCKET_NAME,
      Key: key,
      ContentType: normalizedMime,
      ContentLength: Math.floor(fileSize),
      CacheControl: "public, max-age=31536000, immutable",
    });

    const signedUrl = await getSignedUrl(r2Client, command, { expiresIn: 900 });

    const publicUrl = R2_PUBLIC_DOMAIN
      ? `${R2_PUBLIC_DOMAIN.replace(/\/$/, "")}/${key}`
      : `https://${R2_BUCKET_NAME}.${R2_ACCOUNT_ID}.r2.cloudflarestorage.com/${key}`;

    logSecurityEvent({ event: "upload_presign", ip, route: "/api/upload/presigned", method: "POST", detail: `${normalizedMime}:${Math.floor(fileSize)}` });
    return NextResponse.json({ signedUrl, publicUrl, key });
  } catch (err) {
    logSecurityEvent({
      event: "api_error",
      ip,
      route: "/api/upload/presigned",
      method: "POST",
      detail: err instanceof Error ? err.message : "unknown",
    });
    return NextResponse.json(
      { error: "Failed to generate upload URL." },
      { status: 500 }
    );
  }
}
