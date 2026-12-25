import { AdminShell } from "@/components/admin-shell";
import { AutoSignOut } from "@/components/auto-sign-out";
import { requireAdmin } from "@/lib/auth";

export default async function Layout({ children }: { children: React.ReactNode }) {
  const admin = await requireAdmin();
  return (
    <>
      <AutoSignOut msLeft={admin.sessionMsLeft} loginUrl="/login?het-phien=1" />
      <AdminShell username={admin.username}>{children}</AdminShell>
    </>
  );
}
