import Link from "next/link";
import { sql } from "@/lib/db";
import { formatDateTime } from "@/lib/time";
import { numberVi } from "@/lib/utils";

function one(v: string|string[]|undefined) { return Array.isArray(v) ? v[0] : v || ""; }

export default async function TransactionsPage({ searchParams }: { searchParams: Promise<Record<string,string|string[]|undefined>> }) {
  const q = await searchParams;
  const from = one(q.from), to = one(q.to), consumer = one(q.consumer), employee = one(q.employee);
  const consumers = await sql`SELECT id, name FROM fuel_consumers WHERE active=true ORDER BY name`;
  const rows = await sql`
    SELECT t.id, t.effective_liters, t.effective_status, t.occurred_at, t.work_area, t.note,
      e.employee_no, e.full_name, hu.code AS home_unit, c.id AS consumer_id, c.name AS consumer_name
    FROM fuel_transactions_effective t
    JOIN employees e ON e.id=t.receiver_employee_id
    JOIN units hu ON hu.id=t.receiver_home_unit_id
    JOIN fuel_consumers c ON c.id=t.consumer_id
    WHERE (${from || null}::date IS NULL OR (t.occurred_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date >= ${from || null}::date)
      AND (${to || null}::date IS NULL OR (t.occurred_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date <= ${to || null}::date)
      AND (${consumer || null}::uuid IS NULL OR c.id = ${consumer || null}::uuid)
      AND (${employee || ""} = '' OR e.employee_no ILIKE ${"%"+employee+"%"} OR e.full_name ILIKE ${"%"+employee+"%"})
    ORDER BY t.occurred_at DESC
    LIMIT 1000
  `;
  const total = rows.reduce((s,r)=>s+Number(r.effective_liters),0);
  return <>
    <h1 className="page-title">Lịch sử cấp dầu</h1><div className="page-subtitle">Một giao dịch = XSC nhận dầu từ Xưởng Clinker và sử dụng ngay cho đúng đối tượng.</div>
    <div className="spacer" />
    <form className="card card-body" method="get"><div className="form-grid">
      <div><label className="label">Từ ngày</label><input className="input" type="date" name="from" defaultValue={from}/></div>
      <div><label className="label">Đến ngày</label><input className="input" type="date" name="to" defaultValue={to}/></div>
      <div><label className="label">Đối tượng</label><select className="select" name="consumer" defaultValue={consumer}><option value="">Tất cả</option>{consumers.map(c=><option key={String(c.id)} value={String(c.id)}>{String(c.name)}</option>)}</select></div>
      <div><label className="label">SDB / Họ tên</label><input className="input" name="employee" defaultValue={employee}/></div>
    </div><div className="spacer"/><div className="actions"><button className="btn btn-primary">Lọc dữ liệu</button><Link href="/transactions" className="btn btn-secondary">Xóa lọc</Link></div></form>
    <div className="spacer" />
    <div className="stat" style={{ maxWidth:320 }}><div className="stat-label">Tổng theo bộ lọc</div><div className="stat-value">{numberVi(total)} L</div><div style={{ color:"#667085", fontSize:13 }}>{rows.length} giao dịch</div></div>
    <div className="spacer" />
    <section className="card"><div className="table-wrap"><table><thead><tr><th>Thời gian</th><th>CBCNV</th><th>Đơn vị</th><th>Đối tượng</th><th>Khu vực</th><th>Số lít</th><th>Trạng thái</th><th></th></tr></thead><tbody>
      {rows.map(r=><tr key={String(r.id)}><td>{formatDateTime(String(r.occurred_at))}</td><td>{String(r.employee_no)}<br/><strong>{String(r.full_name)}</strong></td><td>{String(r.home_unit)}</td><td>{String(r.consumer_name)}</td><td>{String(r.work_area || "-")}</td><td><strong>{numberVi(r.effective_liters)} L</strong></td><td>{String(r.effective_status)==="void"?<span className="badge badge-danger">Đã hủy</span>:String(r.effective_status)==="correct"?<span className="badge badge-warn">Đã điều chỉnh</span>:<span className="badge badge-ok">Hợp lệ</span>}</td><td><Link className="btn btn-secondary" href={`/transactions/${String(r.id)}`}>Chi tiết</Link></td></tr>)}
      {!rows.length && <tr><td colSpan={8} style={{ textAlign:"center", color:"#667085" }}>Không có dữ liệu.</td></tr>}
    </tbody></table></div></section>
  </>;
}
