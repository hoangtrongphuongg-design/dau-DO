import { notFound } from "next/navigation";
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
  return <main className="qr-page"><div className="qr-shell">
    <div className="qr-hero">
      <div style={{ fontSize:12, opacity:.8, fontWeight:700 }}>GHI NHẬN LÃNH DẦU</div>
      <h1 style={{ margin:"8px 0 4px", fontSize:25 }}>{String(c.name)}</h1>
      <div style={{ opacity:.85, fontSize:14 }}>Đơn vị: {String(c.owner_unit_code)} · {String(c.location || "")}</div>
    </div>
    <div className="qr-card">
      <FuelEntryForm token={token} requiresWorkArea={Boolean(c.requires_work_area)} consumerName={String(c.name)} />
    </div>
  </div></main>;
}
