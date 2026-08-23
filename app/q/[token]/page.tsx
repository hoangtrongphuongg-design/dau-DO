import { notFound } from "next/navigation";
import { CheckCircle2, Fuel } from "lucide-react";
import { sql } from "@/lib/db";
import { FuelEntryForm } from "@/components/fuel-entry-form";

export default async function FuelQrPage({ params }: { params: Promise<{ token:string }> }) {
  const { token } = await params;
  const rows = await sql`
    SELECT c.id, c.name, c.location, c.category, c.requires_work_area, u.code AS owner_unit_code
    FROM fuel_consumers c
    JOIN units u ON u.id = c.owner_unit_id
    WHERE c.qr_token = ${token} AND c.active = true
    LIMIT 1
  `;
  const c = rows[0];
  if (!c) notFound();

  return (
    <main className="qr-page">
      <div className="qr-shell">
        <div className="qr-hero">
          <div className="qr-brand-row">
            <img className="qr-brand-logo" src="/brand-lion.png" alt="Biểu trưng Nhà máy Xi măng Bình Phước" />
            <div>
              <div className="qr-brand-title">DẦU XSC</div>
              <div className="qr-brand-subtitle">Nhận dầu theo QR · Xưởng Sửa chữa</div>
            </div>
          </div>
        </div>

        <section className="qr-consumer-card">
          <div className="qr-consumer-icon"><Fuel size={28}/></div>
          <div style={{minWidth:0,flex:1}}>
            <h1 className="qr-consumer-name">{String(c.name)}</h1>
            <div className="qr-consumer-meta">QR đã xác định đối tượng nhận dầu · {String(c.owner_unit_code)}{c.location ? ` · ${String(c.location)}` : ""}</div>
          </div>
          <CheckCircle2 size={25} color="#16864a" />
        </section>

        <section className="qr-card">
          <FuelEntryForm token={token} requiresWorkArea={Boolean(c.requires_work_area)} consumerName={String(c.name)} />
        </section>

        <div className="qr-helper">
          <ShieldCheckIcon />
          <div><strong>Tối ưu cho quét QR và nhập liệu nhanh</strong>Nhập đủ 5 số danh bộ, hệ thống tự hiện họ tên; sau đó nhập PIN và số lít để xác nhận.</div>
        </div>
      </div>
    </main>
  );
}

function ShieldCheckIcon(){
  return <div style={{width:34,height:34,borderRadius:10,background:"#d8e9f6",display:"grid",placeItems:"center",color:"#00498f",flex:"0 0 34px"}}><CheckCircle2 size={20}/></div>;
}
