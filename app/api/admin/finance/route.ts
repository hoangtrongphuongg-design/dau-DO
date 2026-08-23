import { NextResponse } from "next/server";
import { z } from "zod";
import { getAdmin } from "@/lib/auth";
import { sql } from "@/lib/db";
import { audit } from "@/lib/audit";

const budgetSchema = z.object({
  type: z.literal("budget"),
  year: z.number().int().min(2020).max(2100),
  amount: z.number().nonnegative(),
  note: z.string().trim().max(500).optional().default(""),
});
const priceSchema = z.object({
  type: z.literal("price"),
  year: z.number().int().min(2020).max(2100),
  month: z.number().int().min(1).max(12),
  price: z.number().positive(),
  note: z.string().trim().max(500).optional().default(""),
});
const schema = z.discriminatedUnion("type", [budgetSchema, priceSchema]);

export async function POST(req: Request) {
  const admin = await getAdmin();
  if (!admin) return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });
  let body: z.infer<typeof schema>;
  try {
    body = schema.parse(await req.json());
  } catch {
    return NextResponse.json({ error: "Dữ liệu chưa hợp lệ" }, { status: 400 });
  }

  const units = await sql`SELECT id FROM units WHERE code='XSC' AND active=true LIMIT 1`;
  if (!units.length) return NextResponse.json({ error: "Không tìm thấy đơn vị XSC" }, { status: 500 });
  const unitId = String(units[0].id);

  if (body.type === "budget") {
    const old = await sql`SELECT id, amount, note FROM annual_fuel_budgets WHERE unit_id=${unitId}::uuid AND budget_year=${body.year} LIMIT 1`;
    const rows = await sql`
      INSERT INTO annual_fuel_budgets(unit_id,budget_year,amount,note,created_by,updated_by)
      VALUES(${unitId}::uuid,${body.year},${body.amount},${body.note || null},${admin.id}::uuid,${admin.id}::uuid)
      ON CONFLICT(unit_id,budget_year) DO UPDATE SET
        amount=EXCLUDED.amount,
        note=EXCLUDED.note,
        updated_by=${admin.id}::uuid,
        updated_at=now()
      RETURNING id, amount, note
    `;
    await audit({
      actorType:"admin", actorId:admin.id, action:"annual_budget_applied", entityType:"annual_fuel_budget", entityId:String(rows[0].id),
      metadata:{ year:body.year, before:old[0] || null, after:{amount:Number(rows[0].amount), note:rows[0].note || null} }
    });
    return NextResponse.json({ ok:true, message:`Đã áp dụng ngân sách năm ${body.year}.` });
  }

  const effectiveMonth = `${body.year}-${String(body.month).padStart(2,"0")}-01`;
  const old = await sql`SELECT id, price_per_liter, note FROM monthly_fuel_prices WHERE unit_id=${unitId}::uuid AND effective_month=${effectiveMonth}::date LIMIT 1`;
  const rows = await sql`
    INSERT INTO monthly_fuel_prices(unit_id,effective_month,price_per_liter,note,created_by,updated_by)
    VALUES(${unitId}::uuid,${effectiveMonth}::date,${body.price},${body.note || null},${admin.id}::uuid,${admin.id}::uuid)
    ON CONFLICT(unit_id,effective_month) DO UPDATE SET
      price_per_liter=EXCLUDED.price_per_liter,
      note=EXCLUDED.note,
      updated_by=${admin.id}::uuid,
      updated_at=now()
    RETURNING id, price_per_liter, note
  `;
  await audit({
    actorType:"admin", actorId:admin.id, action:"monthly_price_applied", entityType:"monthly_fuel_price", entityId:String(rows[0].id),
    metadata:{ effective_month:effectiveMonth, before:old[0] || null, after:{price_per_liter:Number(rows[0].price_per_liter), note:rows[0].note || null} }
  });
  return NextResponse.json({ ok:true, message:`Đã áp giá tháng ${String(body.month).padStart(2,"0")}/${body.year}.` });
}
