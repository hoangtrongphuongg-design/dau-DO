import { QrCode } from "lucide-react";
import { sql } from "@/lib/db";
import { ConsumerCard } from "@/components/consumer-card";
import { getAppUrl } from "@/lib/app-url";

export default async function Page(){
  const rows=await sql`SELECT c.id,c.code,c.name,c.location,c.category,c.requires_work_area,c.active,c.qr_token,u.code AS owner_unit FROM fuel_consumers c JOIN units u ON u.id=c.owner_unit_id ORDER BY c.created_at`;
  const appUrl=getAppUrl();
  return <>
    <div className="page-head"><h1 className="page-title">Thiết bị & QR</h1><div className="page-subtitle">Mỗi đối tượng có QR token ngẫu nhiên. Khi token bị lộ, Admin có thể tạo QR mới mà không ảnh hưởng lịch sử giao dịch.</div></div>
    <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(320px,1fr))',gap:16}}>
      {rows.map(r=><ConsumerCard key={String(r.id)} id={String(r.id)} name={String(r.name)} code={String(r.code)} location={String(r.location||'')} ownerUnit={String(r.owner_unit)} url={`${appUrl}/q/${String(r.qr_token)}`} />)}
    </div>
  </>;
}
