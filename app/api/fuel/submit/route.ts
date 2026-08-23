import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { sql } from "@/lib/db";
import { CLINKER_SOURCE_CODE } from "@/lib/constants";
import { clearFailures, getClientIp, isRateLimited, registerFailure } from "@/lib/security";
import { audit } from "@/lib/audit";

const schema = z.object({
  token: z.string().min(20).max(200),
  employee_no: z.string().regex(/^\d{5}$/),
  pin: z.string().regex(/^\d{4}$/),
  liters: z.union([z.string(), z.number()]),
  work_area: z.string().max(100).nullable().optional(),
  note: z.string().max(500).nullable().optional(),
  request_id: z.string().uuid(),
});

function parseLiters(value: string | number) {
  const number = Number(String(value).replace(",", "."));
  return Number.isFinite(number) && number > 0 ? Math.round(number * 100) / 100 : null;
}

export async function POST(req: Request) {
  let body: z.infer<typeof schema>;
  try {
    body = schema.parse(await req.json());
  } catch {
    return NextResponse.json({ error: "Dữ liệu không hợp lệ" }, { status: 400 });
  }

  const liters = parseLiters(body.liters);
  if (!liters) return NextResponse.json({ error: "Số lít phải lớn hơn 0." }, { status: 400 });

  const ip = getClientIp(req.headers);
  const rateKey = `${body.employee_no}:${ip}`;
  if (await isRateLimited("fuel_pin", rateKey, 5, 15)) {
    return NextResponse.json({ error: "PIN sai quá nhiều lần. Vui lòng thử lại sau 15 phút." }, { status: 429 });
  }

  const rows = await sql`
    SELECT e.id AS employee_id, e.full_name, e.pin_hash, e.unit_id AS home_unit_id, hu.code AS home_unit_code,
      c.id AS consumer_id, c.name AS consumer_name, c.owner_unit_id, c.requires_work_area,
      (e.unit_id = c.owner_unit_id OR EXISTS (
        SELECT 1 FROM unit_authorizations a
        WHERE a.employee_id = e.id AND a.unit_id = c.owner_unit_id
          AND a.revoked_at IS NULL AND now() BETWEEN a.valid_from AND a.valid_to
      )) AS allowed,
      s.id AS source_id
    FROM employees e
    JOIN units hu ON hu.id = e.unit_id
    CROSS JOIN fuel_consumers c
    CROSS JOIN fuel_sources s
    WHERE e.employee_no = ${body.employee_no} AND e.active = true
      AND c.qr_token = ${body.token} AND c.active = true
      AND s.code = ${CLINKER_SOURCE_CODE} AND s.active = true
    LIMIT 1
  `;

  const row = rows[0];
  if (!row) return NextResponse.json({ error: "CBCNV, QR hoặc nguồn dầu không hợp lệ." }, { status: 404 });
  if (!row.allowed) {
    return NextResponse.json({ error: "CBCNV không có quyền châm dầu cho đơn vị này tại thời điểm hiện tại." }, { status: 403 });
  }
  if (row.requires_work_area && !body.work_area) {
    return NextResponse.json({ error: "Bắt buộc chọn khu vực sử dụng." }, { status: 400 });
  }
  if (row.requires_work_area && body.work_area === "Khác" && !body.note?.trim()) {
    return NextResponse.json({ error: "Chọn 'Khác' thì phải nhập nội dung công việc." }, { status: 400 });
  }

  if (!(await bcrypt.compare(body.pin, String(row.pin_hash)))) {
    await registerFailure("fuel_pin", rateKey);
    return NextResponse.json({ error: "PIN không đúng." }, { status: 401 });
  }
  await clearFailures("fuel_pin", rateKey);

  const inserted = await sql`
    INSERT INTO fuel_transactions (
      request_id, source_id, consumer_id, receiver_employee_id,
      receiver_home_unit_id, consumer_owner_unit_id, liters, work_area, note
    )
    VALUES (
      ${body.request_id}::uuid, ${row.source_id}::uuid, ${row.consumer_id}::uuid, ${row.employee_id}::uuid,
      ${row.home_unit_id}::uuid, ${row.owner_unit_id}::uuid, ${liters}, ${body.work_area || null}, ${body.note?.trim() || null}
    )
    ON CONFLICT (request_id) DO NOTHING
    RETURNING id, liters
  `;

  let transaction = inserted[0];
  if (!transaction) {
    const existing = await sql`
      SELECT id, liters FROM fuel_transactions WHERE request_id = ${body.request_id}::uuid LIMIT 1
    `;
    transaction = existing[0];
  } else {
    await audit({
      actorType: "employee",
      actorId: String(row.employee_id),
      action: "fuel_transaction_created",
      entityType: "fuel_transaction",
      entityId: String(transaction.id),
      metadata: { consumer: String(row.consumer_name), liters },
    });
  }

  return NextResponse.json({
    transaction: {
      id: String(transaction.id),
      liters: Number(transaction.liters),
      employee_name: String(row.full_name),
    },
  });
}
