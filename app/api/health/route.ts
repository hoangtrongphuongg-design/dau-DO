import { NextResponse } from "next/server";
import { sql } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const [db,schema] = await Promise.all([
      sql`SELECT 1 AS ok`,
      sql`
        SELECT
          EXISTS(SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='fuel_transactions' AND column_name='entry_method') AS tx_entry_method,
          EXISTS(SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='fuel_transactions_effective' AND column_name='entry_method') AS view_entry_method,
          to_regclass('public.annual_fuel_budgets') IS NOT NULL AS annual_budget_table,
          to_regclass('public.monthly_fuel_prices') IS NOT NULL AS monthly_price_table
      `,
    ]);
    const sessionSecret = process.env.SESSION_SECRET?.trim() || "";
    const s=schema[0]||{};
    const schemaReady=Boolean(s.tx_entry_method&&s.view_entry_method&&s.annual_budget_table&&s.monthly_price_table);
    return NextResponse.json({
      ok: Number(db[0]?.ok) === 1 && schemaReady && sessionSecret.length >= 32,
      database: "connected",
      session_secret: sessionSecret.length >= 32 ? "configured" : "invalid",
      schema: schemaReady ? "ready" : "needs_patch",
    });
  } catch (error) {
    console.error("[health]", error);
    return NextResponse.json(
      { ok: false, database: "error", session_secret: "unknown", schema: "unknown" },
      { status: 500 },
    );
  }
}
