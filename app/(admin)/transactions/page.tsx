import Link from "next/link";
import { Droplet } from "lucide-react";
import { sql } from "@/lib/db";
import { formatDateTime } from "@/lib/time";
import { numberVi } from "@/lib/utils";
import { ManualTransactionDialog } from "@/components/manual-transaction-dialog";

function one(v: string|string[]|undefined) { return Array.isArray(v) ? v[0] : v || ""; }
function dateParam(v:string){return /^\d{4}-\d{2}-\d{2}$/.test(v)?v:"";}
function uuidParam(v:string){return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(v)?v:"";}

export default async function TransactionsPage({ searchParams }: { searchParams: Promise<Record<string,string|string[]|undefined>> }) {
  const q = await searchParams;
  const from = dateParam(one(q.from)), to = dateParam(one(q.to)), consumer = uuidParam(one(q.consumer)), employee = one(q.employee).slice(0,120);

  const [consumers, employees, rows] = await Promise.all([
    sql`SELECT id, name, requires_work_area FROM fuel_consumers WHERE active=true ORDER BY name`,
    sql`SELECT e.employee_no,e.full_name,u.code AS unit_code FROM employees e JOIN units u ON u.id=e.unit_id WHERE e.active=true ORDER BY e.full_name`,
    sql`
      SELECT
        t.id,
        CASE
          WHEN latest.action='void' THEN 0::numeric
          WHEN latest.action='correct' THEN latest.corrected_liters
          ELSE t.liters
        END AS effective_liters,
        COALESCE(latest.action,'original') AS effective_status,
        t.occurred_at,
        t.work_area,
        t.note,
        t.entry_method,
        e.employee_no,
        e.full_name,
        hu.code AS home_unit,
        c.id AS consumer_id,
        c.name AS consumer_name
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
      JOIN fuel_consumers c ON c.id=t.consumer_id
      WHERE (${from || null}::date IS NULL OR (t.occurred_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date >= ${from || null}::date)
        AND (${to || null}::date IS NULL OR (t.occurred_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date <= ${to || null}::date)
        AND (${consumer || null}::uuid IS NULL OR c.id = ${consumer || null}::uuid)
        AND (${employee || ""} = '' OR e.employee_no ILIKE ${"%"+employee+"%"} OR e.full_name ILIKE ${"%"+employee+"%"})
      ORDER BY t.occurred_at DESC,t.created_at DESC
      LIMIT 1000
    `,
  ]);

  const total = rows.reduce((s,r)=>s+Number(r.effective_liters||0),0);

  return <>
    <div className="page-head"><div style={{display:"flex",justifyContent:"space-between",gap:16,alignItems:"center",flexWrap:"wrap",position:"relative",zIndex:2}}><div><h1 className="page-title">Giao dịch dầu</h1><div className="page-subtitle">Một giao dịch đồng thời thể hiện XSC nhận dầu từ bồn Xưởng Clinker và sử dụng ngay cho đúng xe, thiết bị hoặc mục đích công việc.</div></div><ManualTransactionDialog consumers={consumers.map(c=>({id:String(c.id),name:String(c.name),requires_work_area:Boolean(c.requires_work_area)}))} employees={employees.map(e=>({employee_no:String(e.employee_no),full_name:String(e.full_name),unit_code:String(e.unit_code)}))}/></div></div>

    <form className="card card-body" method="get"><div className="form-grid">
      <div><label className="label">Từ ngày</label><input className="input" type="date" name="from" defaultValue={from}/></div>
      <div><label className="label">Đến ngày</label><input className="input" type="date" name="to" defaultValue={to}/></div>
      <div><label className="label">Đối tượng</label><select className="select" name="consumer" defaultValue={consumer}><option value="">Tất cả</option>{consumers.map(c=><option key={String(c.id)} value={String(c.id)}>{String(c.name)}</option>)}</select></div>
      <div><label className="label">SDB / Họ tên</label><input className="input" name="employee" defaultValue={employee} placeholder="Nhập SDB hoặc họ tên"/></div>
    </div><div className="spacer"/><div className="actions"><button className="btn btn-primary">Lọc dữ liệu</button><Link href="/transactions" className="btn btn-secondary">Xóa lọc</Link></div></form>

    <div className="spacer"/>
    <div className="stat" style={{maxWidth:360}}><div className="stat-icon"><Droplet size={22}/></div><div><div className="stat-label">Tổng theo bộ lọc</div><div className="stat-value">{numberVi(total)} L</div><div style={{color:"#718095",fontSize:12,marginTop:2}}>{rows.length} giao dịch</div></div></div>
    <div className="spacer"/>

    <section className="card"><div className="table-wrap"><table><thead><tr><th>Thời gian</th><th>CBCNV</th><th>Đơn vị</th><th>Đối tượng</th><th>Khu vực</th><th>Số lít</th><th>Nguồn nhập</th><th>Trạng thái</th><th></th></tr></thead><tbody>
      {rows.map(r=><tr key={String(r.id)}><td>{formatDateTime(String(r.occurred_at))}</td><td>{String(r.employee_no)}<br/><strong>{String(r.full_name)}</strong></td><td>{String(r.home_unit)}</td><td>{String(r.consumer_name)}</td><td>{String(r.work_area || "-")}</td><td><strong>{numberVi(r.effective_liters)} L</strong></td><td>{String(r.entry_method)==="admin_manual"?<span className="badge badge-warn">Admin bổ sung</span>:<span className="badge">QR</span>}</td><td>{String(r.effective_status)==="void"?<span className="badge badge-danger">Đã hủy</span>:String(r.effective_status)==="correct"?<span className="badge badge-warn">Đã điều chỉnh</span>:<span className="badge badge-ok">Hợp lệ</span>}</td><td><Link className="btn btn-secondary" href={`/transactions/${String(r.id)}`}>Chi tiết</Link></td></tr>)}
      {!rows.length&&<tr><td colSpan={9} style={{textAlign:"center",color:"#718095",padding:"28px 16px"}}>Chưa có giao dịch phù hợp với bộ lọc.</td></tr>}
    </tbody></table></div></section>
  </>;
}
