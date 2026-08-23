import { NextResponse } from "next/server";
import { ADMIN_COOKIE_NAME, getAdmin } from "@/lib/auth";
import { audit } from "@/lib/audit";

export async function POST(req: Request) {
  const admin = await getAdmin();
  if (admin) {
    try {
      await audit({
        actorType: "admin",
        actorId: admin.id,
        action: "logout",
        entityType: "admin_user",
        entityId: admin.id,
      });
    } catch (error) {
      console.error("[admin-logout] Ghi audit thất bại", error);
    }
  }

  const response = NextResponse.redirect(new URL("/login", req.url), 303);
  response.cookies.set(ADMIN_COOKIE_NAME, "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
  return response;
}
