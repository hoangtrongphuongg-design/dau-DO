import { sql } from "@/lib/db";
import { ConsumerCard } from "@/components/consumer-card";
import { ConsumerCreateButton } from "@/components/consumer-create-button";
import { getAppUrl } from "@/lib/app-url";

export default async function Page(){
  const rows=await sql`SELECT c.id,c.code,c.name,c.location,c.category,c.requires_work_area,c.active,c.qr_token,u.code AS owner_unit FROM fuel_consumers c JOIN units u ON u.id=c.owner_unit_id ORDER BY c.created_at`;
  const appUrl=getAppUrl();
  return <>
    <div className="page-head">
      <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:14,flexWrap:"wrap"}}>
        <div>
          <h1 className="page-title">Thiết bị & QR</h1>
          <div className="page-subtitle">Mỗi thiết bị được tạo một QR cố định và sử dụng xuyên suốt theo thiết bị.</div>
        </div>
        <ConsumerCreateButton/>
      </div>
    </div>
    <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(320px,1fr))",gap:16}}>
      {rows.map(r=><ConsumerCard key={String(r.id)} id={String(r.id)} name={String(r.name)} code={String(r.code)} location={String(r.location||"")} ownerUnit={String(r.owner_unit)} url={`${appUrl}/q/${String(r.qr_token)}`} active={Boolean(r.active)} />)}
    </div>
  </>;
}
