import { NextResponse } from "next/server";
import { z } from "zod";
import { getAdmin } from "@/lib/auth";
import { sql } from "@/lib/db";
import { audit } from "@/lib/audit";

const patchSchema = z.object({
  name: z.string().trim().min(3).max(180).optional(),
  location: z.string().trim().min(2).max(120).optional(),
  active: z.boolean().optional(),
}).refine((value) => value.name !== undefined || value.location !== undefined || value.active !== undefined);

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const admin = await getAdmin();
  if (!admin) return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });

  const { id } = await params;
  let body: z.infer<typeof patchSchema>;
  try {
    body = patchSchema.parse(await req.json());
  } catch {
    return NextResponse.json({ error: "Dữ liệu không hợp lệ." }, { status: 400 });
  }

  try {
    const rows = await sql`
      UPDATE fuel_consumers
      SET
        name = COALESCE(${body.name ?? null}, name),
        location = COALESCE(${body.location ?? null}, location),
        active = COALESCE(${body.active ?? null}, active),
        updated_at = now()
      WHERE id = ${id}::uuid
      RETURNING id, name, location, active
    `;
    if (!rows.length) return NextResponse.json({ error: "Không tìm thấy thiết bị." }, { status: 404 });

    await audit({
      actorType: "admin",
      actorId: admin.id,
      action: "consumer_updated",
      entityType: "fuel_consumer",
      entityId: id,
      metadata: body,
    });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("[consumers:PATCH]", error);
    return NextResponse.json({ error: "Không thể cập nhật thiết bị." }, { status: 500 });
  }
}
