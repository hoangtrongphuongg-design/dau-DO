"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { BarChart3, Car, FileSpreadsheet, House, KeyRound, LogOut, Menu, ReceiptText, UserCircle2, Users, WalletCards, X } from "lucide-react";
import { ActionModal } from "@/components/ui/action-modal";
import { ConfirmModal } from "@/components/ui/confirm-modal";
import type { ReactNode } from "react";

const links = [
  ["/dashboard", "Tổng quan", BarChart3],
  ["/transactions", "Giao dịch", ReceiptText],
  ["/consumers", "Thiết bị & QR", Car],
  ["/employees", "CBCNV", Users],
  ["/authorizations", "Phân quyền XSC", KeyRound],
  ["/finance", "Ngân sách & chi phí", WalletCards],
  ["/reports", "Báo cáo / Excel", FileSpreadsheet],
] as const;

function NavLinks({ pathname, onNavigate }: { pathname:string; onNavigate?:()=>void }) {
  return (
    <nav className="sidebar-nav">
      {links.map(([href,label,Icon]) => {
        const active = pathname === href || (href !== "/dashboard" && pathname.startsWith(`${href}/`));
        return (
          <Link key={href} href={href} className={active ? "active" : ""} onClick={onNavigate}>
            <Icon size={19} /> {label}
          </Link>
        );
      })}
    </nav>
  );
}

export function AdminShell({ username, children }: { username: string; children: ReactNode }) {
  const pathname = usePathname();
  const [drawer, setDrawer] = useState(false);
  const [logoutConfirm, setLogoutConfirm] = useState(false);
  const [logoutLoading, setLogoutLoading] = useState(false);
  const [logoutError, setLogoutError] = useState("");

  async function logout() {
    setLogoutLoading(true);
    try {
      const res = await fetch("/api/admin/logout", {method:"POST"});
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setLogoutConfirm(false);
        setLogoutError(data.error || "Không thể đăng xuất.");
        return;
      }
      window.location.assign("/login");
    } catch {
      setLogoutConfirm(false);
      setLogoutError("Không kết nối được máy chủ.");
    } finally {
      setLogoutLoading(false);
    }
  }

  return (
    <div className="shell">
      <aside className="sidebar">
        <div className="sidebar-brand">
          <img src="/brand-lion.png" className="sidebar-logo" alt="Biểu trưng Nhà máy Xi măng Bình Phước" />
          <div className="sidebar-factory">NHÀ MÁY XI MĂNG BÌNH PHƯỚC</div>
          <div className="sidebar-title">DẦU XSC</div>
          <div className="sidebar-subtitle">Xưởng sửa chữa</div>
        </div>
        <NavLinks pathname={pathname} />
        <div className="sidebar-bottom">
          <div className="sidebar-admin">
            <div className="sidebar-admin-icon"><UserCircle2 size={24}/></div>
            <div><strong>{username}</strong><span>Quản trị hệ thống</span></div>
          </div>
        </div>
      </aside>

      <main className="main">
        <header className="topbar">
          <div className="topbar-left">
            <a href="https://nmbp.company" className="portal-home" aria-label="Về trang chủ nmbp.company"><House size={18} aria-hidden="true"/><span>Trang chủ</span></a>
            <button type="button" className="mobile-menu-button" onClick={() => setDrawer(true)} aria-label="Mở menu"><Menu size={21}/></button>
            <div>
              <div className="topbar-brand">DẦU XSC</div>
              <div className="topbar-meta">Theo dõi nhận và sử dụng dầu Xưởng Sửa chữa</div>
            </div>
          </div>
          <button type="button" className="btn btn-secondary" onClick={() => setLogoutConfirm(true)}><LogOut size={17}/>Đăng xuất</button>
        </header>

        <div className="content">{children}</div>
      </main>

      {drawer ? (
        <div className="mobile-drawer-backdrop" onMouseDown={(e) => { if (e.currentTarget === e.target) setDrawer(false); }}>
          <aside className="mobile-drawer">
            <div style={{display:"flex",justifyContent:"space-between",alignItems:"center"}}>
              <div style={{fontWeight:900,fontSize:20}}>DẦU XSC</div>
              <button type="button" className="mobile-menu-button" style={{display:"grid",background:"rgba(255,255,255,.12)",borderColor:"rgba(255,255,255,.15)",color:"white"}} onClick={() => setDrawer(false)}><X size={20}/></button>
            </div>
            <NavLinks pathname={pathname} onNavigate={() => setDrawer(false)} />
          </aside>
        </div>
      ) : null}

      <ConfirmModal
        open={logoutConfirm}
        title="Đăng xuất khỏi hệ thống?"
        description="Phiên quản trị hiện tại sẽ kết thúc trên thiết bị này."
        confirmLabel="Đăng xuất"
        danger
        loading={logoutLoading}
        onCancel={() => setLogoutConfirm(false)}
        onConfirm={logout}
      />
      <ActionModal open={Boolean(logoutError)} title="Không thể đăng xuất" description={logoutError} tone="error" onClose={() => setLogoutError("")} />
    </div>
  );
}
