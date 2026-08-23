import Link from "next/link";
import { BarChart3, Car, FileSpreadsheet, Fuel, KeyRound, LogOut, ReceiptText, Users } from "lucide-react";
import type { ReactNode } from "react";

const links = [
  ["/dashboard", "Tổng quan", BarChart3],
  ["/transactions", "Lịch sử cấp dầu", ReceiptText],
  ["/consumers", "Thiết bị & QR", Car],
  ["/employees", "CBCNV", Users],
  ["/authorizations", "Quyền hỗ trợ XSC", KeyRound],
  ["/reports", "Báo cáo / Excel", FileSpreadsheet],
] as const;

export function AdminShell({ username, children }: { username: string; children: ReactNode }) {
  return (
    <div className="shell">
      <aside className="sidebar">
        <div className="sidebar-brand"><Fuel size={22} style={{ display:"inline", marginRight:8 }} />DẦU XSC</div>
        <nav className="sidebar-nav">
          {links.map(([href,label,Icon]) => <Link key={href} href={href}><Icon size={17} style={{ display:"inline", marginRight:8 }} />{label}</Link>)}
        </nav>
      </aside>
      <main className="main">
        <header className="topbar">
          <div><strong>DẦU XSC</strong></div>
          <div className="actions"><span style={{ color:"#667085", fontSize:13 }}>Admin: {username}</span><form action="/api/admin/logout" method="post"><button className="btn btn-secondary" type="submit"><LogOut size={16}/>Đăng xuất</button></form></div>
        </header>
        <div className="content">{children}</div>
      </main>
    </div>
  );
}
