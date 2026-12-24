import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { sql } from "@/lib/db";

export const ADMIN_COOKIE_NAME = "dau_xsc_admin";
export const ADMIN_SESSION_MAX_AGE = 60 * 60 * 8; // 8 giờ

function sessionSecret() {
  const value = process.env.SESSION_SECRET?.trim();
  if (!value || value.length < 32) {
    throw new Error("SESSION_SECRET phải có ít nhất 32 ký tự");
  }
  return new TextEncoder().encode(value);
}

export async function createAdminToken(user: { id: string; username: string }) {
  return new SignJWT({ username: user.username })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(user.id)
    .setIssuedAt()
    .setExpirationTime(`${ADMIN_SESSION_MAX_AGE}s`)
    .sign(sessionSecret());
}

export function adminCookieOptions() {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
    maxAge: ADMIN_SESSION_MAX_AGE,
  };
}

export async function getAdmin() {
  try {
    const store = await cookies();
    const token = store.get(ADMIN_COOKIE_NAME)?.value;
    if (!token) return null;

    const { payload } = await jwtVerify(token, sessionSecret(), { algorithms: ["HS256"] });
    if (!payload.sub) return null;

    const rows = await sql`
      SELECT id, username, active
      FROM admin_users
      WHERE id = ${payload.sub}::uuid
      LIMIT 1
    `;

    if (!rows[0]?.active) return null;
    return { id: String(rows[0].id), username: String(rows[0].username) };
  } catch (error) {
    console.error("[auth:getAdmin] Không xác thực được session Admin", error);
    return null;
  }
}

export async function requireAdmin() {
  const admin = await getAdmin();
  if (!admin) redirect("/login");
  return admin;
}
