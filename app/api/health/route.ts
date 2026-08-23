import { NextResponse } from "next/server";
import { sql } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const db = await sql`SELECT 1 AS ok`;
    const sessionSecret = process.env.SESSION_SECRET?.trim() || "";
    return NextResponse.json({
      ok: Number(db[0]?.ok) === 1,
      database: "connected",
      session_secret: sessionSecret.length >= 32 ? "configured" : "invalid",
    });
  } catch (error) {
    console.error("[health]", error);
    return NextResponse.json(
      { ok: false, database: "error", session_secret: "unknown" },
      { status: 500 },
    );
  }
}
