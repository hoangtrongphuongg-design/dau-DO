import { NextResponse } from "next/server";
import { z } from "zod";
import { sql } from "@/lib/db";
import { ADMIN_COOKIE_NAME, adminCookieOptions, createAdminToken } from "@/lib/auth";
import { sessionSecondsFor } from "@/lib/session-device";
import { clearFailures, getClientIp, isRateLimited, registerFailure } from "@/lib/security";
import { audit } from "@/lib/audit";

const bodySchema = z.object({
  username: z.string().trim().min(1).max(80),
  password: z.string().min(1).max(200),
});

export async function POST(req: Request) {
  try {
    const ip = getClientIp(req.headers);

    let body: z.infer<typeof bodySchema>;
    try {
      body = bodySchema.parse(await req.json());
    } catch {
      return NextResponse.json({ error: "Dữ liệu không hợp lệ" }, { status: 400 });
    }

    const key = `${body.username.toLowerCase()}:${ip}`;
    if (await isRateLimited("admin_login", key, 5, 15)) {
      return NextResponse.json(
        { error: "Đăng nhập sai quá nhiều lần. Vui lòng thử lại sau 15 phút." },
        { status: 429 },
      );
    }

    // Admin được tạo/cập nhật bằng pgcrypto trong Neon SQL Editor.
    // Kiểm tra mật khẩu ngay trong PostgreSQL để tránh khác biệt định dạng bcrypt
    // giữa pgcrypto ($2a$) và thư viện JavaScript.
    const rows = await sql`
      SELECT id, username, active
      FROM admin_users
      WHERE lower(username) = lower(${body.username})
        AND active = true
        AND crypt(${body.password}, password_hash) = password_hash
      LIMIT 1
    `;
    const user = rows[0];

    if (!user) {
      await registerFailure("admin_login", key);
      return NextResponse.json({ error: "Sai tài khoản hoặc mật khẩu" }, { status: 401 });
    }

    await clearFailures("admin_login", key);

    const seconds = sessionSecondsFor(req.headers.get("user-agent"), req.headers.get("cookie"));
    const token = await createAdminToken({
      id: String(user.id),
      username: String(user.username),
    }, seconds);

    const response = NextResponse.json({ ok: true });
    response.cookies.set(ADMIN_COOKIE_NAME, token, adminCookieOptions(seconds));

    // Audit không được phép làm hỏng một lần đăng nhập đã xác thực thành công.
    try {
      await audit({
        actorType: "admin",
        actorId: String(user.id),
        action: "login",
        entityType: "admin_user",
        entityId: String(user.id),
      });
    } catch (auditError) {
      console.error("[admin-login] Ghi audit thất bại", auditError);
    }

    return response;
  } catch (error) {
    console.error("[admin-login] Lỗi hệ thống", error);
    return NextResponse.json(
      { error: "Lỗi hệ thống khi đăng nhập. Kiểm tra cấu hình Vercel/Neon." },
      { status: 500 },
    );
  }
}
