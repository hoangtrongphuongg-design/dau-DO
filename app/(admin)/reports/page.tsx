import { FileSpreadsheet } from "lucide-react";
import { sql } from "@/lib/db";
import { ReportExportForm } from "@/components/report-export-form";

export default async function Page(){
  const consumers=await sql`SELECT id,name FROM fuel_consumers WHERE active=true ORDER BY name`;
  return <>
    <div className="page-head"><h1 className="page-title">Báo cáo / Excel</h1><div className="page-subtitle">Xuất lịch sử nhận dầu theo thời gian, đối tượng và đơn vị gốc CBCNV. Số lít trong Excel là số liệu hiệu lực sau điều chỉnh.</div></div>
    <ReportExportForm consumers={consumers.map(c=>({id:String(c.id),name:String(c.name)}))}/>
    <div className="spacer"/>
    <div className="card card-body"><div style={{display:"flex",gap:11,alignItems:"flex-start"}}><span className="quick-icon"><FileSpreadsheet size={20}/></span><div><strong>Nội dung file Excel</strong><p style={{color:'#718095',marginBottom:0,lineHeight:1.55}}>Thời gian, nguồn dầu, số danh bộ, họ tên, đơn vị gốc, đối tượng sử dụng, đơn vị chủ quản, khu vực, số lít gốc, số lít hiệu lực, trạng thái, ghi chú và lý do điều chỉnh gần nhất.</p></div></div></div>
  </>;
}
