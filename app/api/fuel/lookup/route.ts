import { NextResponse } from "next/server";
import { z } from "zod";
import { sql } from "@/lib/db";
import { clearFailures, getClientIp, isRateLimited, registerFailure } from "@/lib/security";

const schema = z.object({
  token: z.string().min(20).max(200),
  employee_no: z.string().regex(/^\d{5}$/),
});

export async function POST(req: Request) {
  const ip = getClientIp(req.headers);
  const key = `lookup:${ip}`;

  if (await isRateLimited("employee_lookup", key, 30, 5)) {
    return NextResponse.json({ error: "Thao tác quá nhiều. Vui lòng thử lại sau 5 phút." }, { status: 429 });
  }

  let body: z.infer<typeof schema>;
  try {
    body = schema.parse(await req.json());
  } catch {
    await registerFailure("employee_lookup", key);
    return NextResponse.json({ error: "Dữ liệu không hợp lệ" }, { status: 400 });
  }

  const rows = await sql`
    SELECT e.id, e.employee_no, e.full_name, hu.code AS unit_code,
      c.owner_unit_id,
      (e.unit_id = c.owner_unit_id OR EXISTS (
        SELECT 1 FROM unit_authorizations a
        WHERE a.employee_id = e.id AND a.unit_id = c.owner_unit_id
          AND a.revoked_at IS NULL AND now() BETWEEN a.valid_from AND a.valid_to
      )) AS allowed
    FROM employees e
    JOIN units hu ON hu.id = e.unit_id
    CROSS JOIN fuel_consumers c
    WHERE e.employee_no = ${body.employee_no} AND e.active = true
      AND c.qr_token = ${body.token} AND c.active = true
    LIMIT 1
  `;

  const employee = rows[0];
  if (!employee) {
    await registerFailure("employee_lookup", key);
    return NextResponse.json({ error: "Không tìm thấy CBCNV hoặc QR không hợp lệ." }, { status: 404 });
  }

  if (!employee.allowed) {
    await registerFailure("employee_lookup", key);
    return NextResponse.json(
      { error: "CBCNV chưa được cấp quyền châm dầu cho XSC tại thời điểm này." },
      { status: 403 },
    );
  }

  await clearFailures("employee_lookup", key);
  return NextResponse.json({
    employee: {
      employee_no: String(employee.employee_no),
      full_name: String(employee.full_name),
      unit_code: String(employee.unit_code),
    },
  });
}
