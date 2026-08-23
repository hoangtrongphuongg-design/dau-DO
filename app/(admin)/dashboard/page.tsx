import Link from "next/link";
import { sql } from "@/lib/db";
import { numberVi } from "@/lib/utils";
import { formatDateTime } from "@/lib/time";

export default async function DashboardPage() {
  const [metrics, breakdown, recent] = await Promise.all([
    sql`
      SELECT
        COALESCE(sum(effective_liters) FILTER (WHERE (occurred_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date = (now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date),0) AS today_liters,
        COALESCE(sum(effective_liters) FILTER (WHERE date_trunc('month', occurred_at AT TIME ZONE 'Asia/Ho_Chi_Minh') = date_trunc('month', now() AT TIME ZONE 'Asia/Ho_Chi_Minh')),0) AS month_liters,
        count(*) FILTER (WHERE date_trunc('month', occurred_at AT TIME ZONE 'Asia/Ho_Chi_Minh') = date_trunc('month', now() AT TIME ZONE 'Asia/Ho_Chi_Minh')) AS month_transactions,
        count(DISTINCT receiver_employee_id) FILTER (WHERE date_trunc('month', occurred_at AT TIME ZONE 'Asia/Ho_Chi_Minh') = date_trunc('month', now() AT TIME ZONE 'Asia/Ho_Chi_Minh')) AS month_people
      FROM fuel_transactions_effective
    `,
    sql`
      SELECT c.name, COALESCE(sum(t.effective_liters),0) AS liters
      FROM fuel_consumers c
      LEFT JOIN fuel_transactions_effective t ON t.consumer_id = c.id
        AND date_trunc('month', t.occurred_at AT TIME ZONE 'Asia/Ho_Chi_Minh') = date_trunc('month', now() AT TIME ZONE 'Asia/Ho_Chi_Minh')
      WHERE c.active = true
      GROUP BY c.id, c.name
      ORDER BY liters DESC, c.name
    `,
    sql`
      SELECT t.id, t.effective_liters, t.effective_status, t.occurred_at, e.employee_no, e.full_name, u.code AS home_unit, c.name AS consumer_name
      FROM fuel_transactions_effective t
      JOIN employees e ON e.id=t.receiver_employee_id
      JOIN units u ON u.id=t.receiver_home_unit_id
      JOIN fuel_consumers c ON c.id=t.consumer_id
      ORDER BY t.occurred_at DESC
      LIMIT 8
    `
  ]);
  const m = metrics[0] || {};
  const max = Math.max(...breakdown.map(r=>Number(r.liters)), 1);
  return <>
    <h1 className="page-title">Tổng quan</h1><div className="page-subtitle">Theo dõi lượng dầu XSC nhận từ bồn dầu Xưởng Clinker và sử dụng ngay.</div>
    <div className="grid-cards">
      <div className="stat"><div className="stat-label">Hôm nay</div><div className="stat-value">{numberVi(m.today_liters)} L</div></div>
      <div className="stat"><div className="stat-label">Tháng này</div><div className="stat-value">{numberVi(m.month_liters)} L</div></div>
      <div className="stat"><div className="stat-label">Lượt nhận tháng</div><div className="stat-value">{numberVi(m.month_transactions)}</div></div>
      <div className="stat"><div className="stat-label">CBCNV nhận dầu tháng</div><div className="stat-value">{numberVi(m.month_people)}</div></div>
    </div>
    <div className="spacer" />
    <section className="card"><div className="card-header"><strong>Lượng dầu nhận theo đối tượng - tháng hiện tại</strong></div><div className="card-body">
      {breakdown.map(r=><div className="bar-row" key={String(r.name)}><div>{String(r.name)}</div><div className="bar-track"><div className="bar-fill" style={{ width:`${Math.max(0,Number(r.liters))/max*100}%` }} /></div><strong style={{ textAlign:"right" }}>{numberVi(r.liters)} L</strong></div>)}
    </div></section>
    <div className="spacer" />
    <section className="card"><div className="card-header" style={{ display:"flex", justifyContent:"space-between", alignItems:"center" }}><strong>Giao dịch gần nhất</strong><Link href="/transactions" className="btn btn-secondary">Xem tất cả</Link></div><div className="table-wrap"><table><thead><tr><th>Thời gian</th><th>CBCNV</th><th>Đơn vị gốc</th><th>Đối tượng</th><th>Số lít</th><th>Trạng thái</th></tr></thead><tbody>
      {recent.map(r=><tr key={String(r.id)}><td>{formatDateTime(String(r.occurred_at))}</td><td>{String(r.employee_no)} - {String(r.full_name)}</td><td>{String(r.home_unit)}</td><td>{String(r.consumer_name)}</td><td><strong>{numberVi(r.effective_liters)} L</strong></td><td>{String(r.effective_status)==="void"?<span className="badge badge-danger">Đã hủy</span>:String(r.effective_status)==="correct"?<span className="badge badge-warn">Đã điều chỉnh</span>:<span className="badge badge-ok">Hợp lệ</span>}</td></tr>)}
      {!recent.length && <tr><td colSpan={6} style={{ textAlign:"center", color:"#667085" }}>Chưa có giao dịch.</td></tr>}
    </tbody></table></div></section>
  </>;
}
