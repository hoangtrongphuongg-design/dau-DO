import { notFound } from "next/navigation";
import { sql } from "@/lib/db";
import { formatDateTime } from "@/lib/time";
import { numberVi } from "@/lib/utils";
import { AdjustmentForm } from "@/components/adjustment-form";

export default async function TransactionDetail({ params }: { params: Promise<{ id:string }> }) {
  const { id } = await params;
  const rows = await sql`
    SELECT t.*, e.employee_no, e.full_name, hu.code AS home_unit, ou.code AS owner_unit,
      c.name AS consumer_name, s.name AS source_name
    FROM fuel_transactions_effective t
    JOIN employees e ON e.id=t.receiver_employee_id
    JOIN units hu ON hu.id=t.receiver_home_unit_id
    JOIN units ou ON ou.id=t.consumer_owner_unit_id
    JOIN fuel_consumers c ON c.id=t.consumer_id
    JOIN fuel_sources s ON s.id=t.source_id
    WHERE t.id=${id}::uuid LIMIT 1
  `;
  if (!rows.length) notFound();
  const t=rows[0];
  const adjustments = await sql`
    SELECT a.*, u.username FROM fuel_transaction_adjustments a JOIN admin_users u ON u.id=a.created_by
    WHERE a.transaction_id=${id}::uuid ORDER BY a.created_at DESC
  `;
  return <>
    <div className="page-head"><h1 className="page-title">Chi tiết giao dịch</h1><div className="page-subtitle">Không sửa trực tiếp bản ghi gốc; mọi thay đổi đều tạo lịch sử điều chỉnh để phục vụ kiểm tra.</div></div>
    <div className="card"><div className="card-body"><div className="kv">
      <div>Thời gian</div><strong>{formatDateTime(String(t.occurred_at))}</strong>
      <div>Nguồn dầu</div><strong>{String(t.source_name)}</strong>
      <div>Người nhận</div><strong>{String(t.employee_no)} - {String(t.full_name)} ({String(t.home_unit)})</strong>
      <div>Đối tượng</div><strong>{String(t.consumer_name)} ({String(t.owner_unit)})</strong>
      <div>Số lít gốc</div><strong>{numberVi(t.liters)} L</strong>
      <div>Số lít hiệu lực</div><strong>{numberVi(t.effective_liters)} L</strong>
      <div>Khu vực</div><strong>{String(t.work_area || "-")}</strong>
      <div>Ghi chú</div><strong>{String(t.note || "-")}</strong>
    </div></div></div>
    <div className="spacer"/><AdjustmentForm transactionId={id} currentLiters={Number(t.effective_liters)} />
    <div className="spacer"/><section className="card"><div className="card-header"><strong>Lịch sử điều chỉnh</strong></div><div className="table-wrap"><table><thead><tr><th>Thời gian</th><th>Admin</th><th>Hành động</th><th>Số lít sửa</th><th>Lý do</th></tr></thead><tbody>
      {adjustments.map(a=><tr key={String(a.id)}><td>{formatDateTime(String(a.created_at))}</td><td>{String(a.username)}</td><td>{String(a.action)==="void"?"Hủy giao dịch":"Điều chỉnh"}</td><td>{a.corrected_liters?`${numberVi(a.corrected_liters)} L`:'-'}</td><td>{String(a.reason)}</td></tr>)}
      {!adjustments.length&&<tr><td colSpan={5} style={{textAlign:"center",color:"#718095"}}>Chưa có điều chỉnh.</td></tr>}
    </tbody></table></div></section>
  </>;
}
