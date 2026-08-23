import { NextResponse } from "next/server";
import { z } from "zod";
import { getAdmin } from "@/lib/auth";
import { sql } from "@/lib/db";
import { audit } from "@/lib/audit";
import { XSC_UNIT_CODE } from "@/lib/constants";

const createSchema = z.object({
  code: z.string().trim().max(50).optional().default(""),
  name: z.string().trim().min(3).max(180),
  location: z.string().trim().min(2).max(120),
});

export async function POST(req: Request) {
  const admin = await getAdmin();
  if (!admin) return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });

  let body: z.infer<typeof createSchema>;
  try {
    body = createSchema.parse(await req.json());
  } catch {
    return NextResponse.json({ error: "Dữ liệu thiết bị không hợp lệ." }, { status: 400 });
  }

  const normalizedCode = body.code
    ? body.code.toUpperCase().replace(/[^A-Z0-9._-]+/g, "-").replace(/^-+|-+$/g, "")
    : "";

  try {
    const rows = await sql`
      INSERT INTO fuel_consumers
        (code, name, owner_unit_id, category, location, qr_token, requires_work_area, active)
      SELECT
        CASE
          WHEN ${normalizedCode} <> '' THEN ${normalizedCode}
          ELSE 'XSC-' || upper(substr(encode(gen_random_bytes(5), 'hex'), 1, 10))
        END,
        ${body.name},
        u.id,
        'vehicle',
        ${body.location},
        encode(gen_random_bytes(24), 'hex'),
        false,
        true
      FROM units u
      WHERE u.code = ${XSC_UNIT_CODE}
      RETURNING id, code, name, location
    `;

    if (!rows.length) {
      return NextResponse.json({ error: "Không tìm thấy đơn vị XSC trong database." }, { status: 500 });
    }

    const created = rows[0];
    await audit({
      actorType: "admin",
      actorId: admin.id,
      action: "consumer_created",
      entityType: "fuel_consumer",
      entityId: String(created.id),
      metadata: { code: String(created.code), name: String(created.name), location: String(created.location) },
    });

    return NextResponse.json({
      ok: true,
      consumer: {
        id: String(created.id),
        code: String(created.code),
        name: String(created.name),
        location: String(created.location),
      },
    });
  } catch (error) {
    console.error("[consumers:POST]", error);
    return NextResponse.json({ error: "Mã thiết bị đã tồn tại hoặc dữ liệu không hợp lệ." }, { status: 409 });
  }
}
