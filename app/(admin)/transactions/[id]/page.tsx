import { notFound } from "next/navigation";
import { sql } from "@/lib/db";
import { formatDateTime, formatDateTimeLocalInput } from "@/lib/time";
import { numberVi } from "@/lib/utils";
import { AdjustmentForm } from "@/components/adjustment-form";

function entryLabel(entryMethod:unknown,manualReason:unknown){if(String(entryMethod)!=="admin_manual")return "Quét QR";return /cập nhật lịch sử bởi admin/i.test(String(manualReason||""))?"Lịch sử":"Admin bổ sung";}

export default async function TransactionDetail({ params }: { params: Promise<{ id:string }> }) {
  const { id } = await params;
  if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)) notFound();
  const rows = await sql`
    SELECT
      t.*,
      CASE WHEN latest.action='void' THEN 0::numeric WHEN latest.action='correct' THEN latest.corrected_liters ELSE t.liters END AS effective_liters,
      COALESCE(latest.action,'original') AS effective_status,
      latest.reason AS latest_adjustment_reason,
      latest.created_at AS latest_adjustment_at,
      e.employee_no,e.full_name,hu.code AS home_unit,ou.code AS owner_unit,
      c.name AS consumer_name,s.name AS source_name
    FROM fuel_transactions t
    LEFT JOIN LATERAL (
      SELECT a.action,a.corrected_liters,a.reason,a.created_at
      FROM fuel_transaction_adjustments a
      WHERE a.transaction_id=t.id
      ORDER BY a.created_at DESC,a.id DESC
      LIMIT 1
    ) latest ON true
    JOIN employees e ON e.id=t.receiver_employee_id
    JOIN units hu ON hu.id=t.receiver_home_unit_id
    JOIN units ou ON ou.id=t.consumer_owner_unit_id
    JOIN fuel_consumers c ON c.id=t.consumer_id
    JOIN fuel_sources s ON s.id=t.source_id
    WHERE t.id=${id}::uuid LIMIT 1
  `;
  if (!rows.length) notFound();
  const t=rows[0];
  const [adjustments,audits,consumers,employees] = await Promise.all([
    sql`SELECT a.*, u.username FROM fuel_transaction_adjustments a JOIN admin_users u ON u.id=a.created_by WHERE a.transaction_id=${id}::uuid ORDER BY a.created_at DESC`,
    sql`SELECT a.*,u.username FROM audit_logs a LEFT JOIN admin_users u ON u.id::text=a.actor_id WHERE a.entity_type='fuel_transaction' AND a.entity_id=${id}::uuid ORDER BY a.created_at DESC`,
    sql`SELECT id,name,requires_work_area FROM fuel_consumers WHERE active=true ORDER BY name`,
    sql`SELECT e.employee_no,e.full_name,u.code AS unit_code FROM employees e JOIN units u ON u.id=e.unit_id WHERE e.active=true ORDER BY e.full_name`
  ]);
  return <>
    <div className="page-head"><h1 className="page-title">Chi tiết giao dịch</h1><div className="page-subtitle">Admin có thể cập nhật dữ liệu khi nhập sai. Mọi thay đổi đều lưu audit trước/sau và lý do chỉnh sửa.</div></div>
    <div className="card"><div className="card-body"><div className="kv">
      <div>Thời gian</div><strong>{formatDateTime(String(t.occurred_at))}</strong>
      <div>Nguồn dầu</div><strong>{String(t.source_name)}</strong>
      <div>Nguồn nhập</div><strong>{entryLabel(t.entry_method,t.manual_reason)}</strong>
      <div>Người nhận</div><strong>{String(t.employee_no)} - {String(t.full_name)} ({String(t.home_unit)})</strong>
      <div>Đối tượng</div><strong>{String(t.consumer_name)} ({String(t.owner_unit)})</strong>
      <div>Số lít gốc</div><strong>{numberVi(t.liters)} L</strong>
      <div>Số lít hiệu lực</div><strong>{numberVi(t.effective_liters)} L</strong>
      <div>Khu vực</div><strong>{String(t.work_area || "-")}</strong>
      <div>Ghi chú</div><strong>{String(t.note || "-")}</strong>
      {String(t.entry_method)==="admin_manual"&&<><div>Lý do bổ sung</div><strong>{String(t.manual_reason||"-")}</strong></>}
    </div></div></div>
    <div className="spacer"/>
    <AdjustmentForm transactionId={id} initial={{consumer_id:String(t.consumer_id),employee_no:String(t.employee_no),liters:Number(t.effective_liters),occurred_at:formatDateTimeLocalInput(String(t.occurred_at)),work_area:String(t.work_area||""),note:String(t.note||""),status:String(t.effective_status)}} consumers={consumers.map(c=>({id:String(c.id),name:String(c.name),requires_work_area:Boolean(c.requires_work_area)}))} employees={employees.map(e=>({employee_no:String(e.employee_no),full_name:String(e.full_name),unit_code:String(e.unit_code)}))}/>
    <div className="spacer"/>
    <section className="card"><div className="card-header"><strong>Nhật ký audit</strong><div style={{fontSize:12,color:"#718095",marginTop:4}}>Lưu người thực hiện, lý do và dữ liệu trước/sau thay đổi.</div></div><div className="table-wrap"><table><thead><tr><th>Thời gian</th><th>Admin</th><th>Hành động</th><th>Lý do</th><th>Chi tiết</th></tr></thead><tbody>
      {audits.map(a=>{const meta=(a.metadata||{}) as Record<string,unknown>;return <tr key={String(a.id)}><td>{formatDateTime(String(a.created_at))}</td><td>{String(a.username||a.actor_type||"-")}</td><td><strong>{String(a.action)}</strong></td><td>{String(meta.reason||"-")}</td><td><details><summary style={{cursor:"pointer",color:"#075ba7",fontWeight:800}}>Xem audit</summary><pre className="audit-json">{JSON.stringify(meta,null,2)}</pre></details></td></tr>})}
      {!audits.length&&<tr><td colSpan={5} style={{textAlign:"center",color:"#718095"}}>Chưa có audit.</td></tr>}
    </tbody></table></div></section>
    <div className="spacer"/>
    <section className="card"><div className="card-header"><strong>Lịch sử điều chỉnh số lít / hủy</strong></div><div className="table-wrap"><table><thead><tr><th>Thời gian</th><th>Admin</th><th>Hành động</th><th>Số lít sửa</th><th>Lý do</th></tr></thead><tbody>
      {adjustments.map(a=><tr key={String(a.id)}><td>{formatDateTime(String(a.created_at))}</td><td>{String(a.username)}</td><td>{String(a.action)==="void"?"Hủy giao dịch":"Điều chỉnh"}</td><td>{a.corrected_liters?`${numberVi(a.corrected_liters)} L`:'-'}</td><td>{String(a.reason)}</td></tr>)}
      {!adjustments.length&&<tr><td colSpan={5} style={{textAlign:"center",color:"#718095"}}>Chưa có điều chỉnh.</td></tr>}
    </tbody></table></div></section>
  </>;
}
