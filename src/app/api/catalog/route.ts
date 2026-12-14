import { NextResponse } from "next/server";
import { getNeonSql } from "@/utils/neon";

export const dynamic = "force-dynamic";

/**
 * Public read-only endpoint returning projects, services, and testimonials from Neon.
 * Replaces direct browser-side database SDK access so zero DB credentials reach the client.
 */
export async function GET() {
  try {
    const sql = getNeonSql();
    const [projects, services, testimonials] = await Promise.all([
      sql.query("SELECT * FROM public.projects ORDER BY id ASC"),
      sql.query("SELECT * FROM public.services ORDER BY id ASC"),
      sql.query("SELECT * FROM public.testimonials ORDER BY id ASC"),
    ]);

    return NextResponse.json(
      { projects, services, testimonials },
      {
        headers: {
          "Cache-Control": "no-store",
        },
      }
    );
  } catch (error) {
    console.error("Failed to fetch public catalog from Neon:", error);
    return NextResponse.json(
      { error: "Failed to load catalog data" },
      { status: 500 }
    );
  }
}
