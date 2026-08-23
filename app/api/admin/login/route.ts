import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { sql } from "@/lib/db";
import { createAdminSession } from "@/lib/auth";
import { clearFailures, getClientIp, isRateLimited, registerFailure } from "@/lib/security";
import { audit } from "@/lib/audit";

const bodySchema = z.object({ username:z.string().min(1).max(80), password:z.string().min(1).max(200) });

export async function POST(req: Request) {
  const ip = getClientIp(req.headers);
  let body;
  try { body = bodySchema.parse(await req.json()); } catch { return NextResponse.json({ error:"Dữ liệu không hợp lệ" }, { status:400 }); }
  const key = `${body.username.toLowerCase()}:${ip}`;
  if (await isRateLimited("admin_login", key, 5, 15)) return NextResponse.json({ error:"Đăng nhập sai quá nhiều lần. Vui lòng thử lại sau 15 phút." }, { status:429 });
  const rows = await sql`SELECT id, username, password_hash, active FROM admin_users WHERE lower(username)=lower(${body.username}) LIMIT 1`;
  const user = rows[0];
  if (!user || !user.active || !(await bcrypt.compare(body.password, String(user.password_hash)))) {
    await registerFailure("admin_login", key);
    return NextResponse.json({ error:"Sai tài khoản hoặc mật khẩu" }, { status:401 });
  }
  await clearFailures("admin_login", key);
  await createAdminSession({ id:String(user.id), username:String(user.username) });
  await audit({ actorType:"admin", actorId:String(user.id), action:"login", entityType:"admin_user", entityId:String(user.id) });
  return NextResponse.json({ ok:true });
}
