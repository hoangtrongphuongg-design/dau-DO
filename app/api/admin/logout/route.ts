import { clearAdminSession, getAdmin } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { NextResponse } from "next/server";

export async function POST(req: Request) {
  const admin = await getAdmin();
  if (admin) await audit({ actorType:"admin", actorId:admin.id, action:"logout", entityType:"admin_user", entityId:admin.id });
  await clearAdminSession();
  return NextResponse.redirect(new URL("/login", req.url), 303);
}
