import Link from "next/link";
import { Car, Droplet, FileSpreadsheet, Fuel, KeyRound, ReceiptText, WalletCards } from "lucide-react";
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
        (SELECT count(*) FROM employees WHERE active=true) AS active_employees,
        (SELECT count(*) FROM fuel_consumers WHERE active=true) AS active_consumers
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
  const monthLabel = new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Ho_Chi_Minh",year:"numeric",month:"2-digit"}).format(new Date()).split("-").reverse().join("/");
  const max = Math.max(...breakdown.map(r=>Number(r.liters)), 1);

  return <>
    <div className="page-head">
      <h1 className="page-title">Tổng quan</h1>
      <div className="page-subtitle">Theo dõi lượng dầu XSC nhận từ bồn dầu Xưởng Clinker và sử dụng ngay cho xe, thiết bị và mục đích công việc.</div>
    </div>

    <div className="quick-actions">
      <Link href="/transactions" className="quick-link"><span className="quick-icon"><ReceiptText size={20}/></span><span>Lịch sử giao dịch</span></Link>
      <Link href="/consumers" className="quick-link"><span className="quick-icon"><Car size={20}/></span><span>Thiết bị & QR</span></Link>
      <Link href="/authorizations" className="quick-link"><span className="quick-icon"><KeyRound size={20}/></span><span>Phân quyền XSC</span></Link>
      <Link href="/finance" className="quick-link"><span className="quick-icon"><WalletCards size={20}/></span><span>Ngân sách & chi phí</span></Link>
      <Link href="/reports" className="quick-link"><span className="quick-icon"><FileSpreadsheet size={20}/></span><span>Xuất báo cáo</span></Link>
    </div>

    <div className="grid-cards">
      <div className="stat"><div className="stat-icon"><Droplet size={22}/></div><div><div className="stat-label">Lượng dầu hôm nay</div><div className="stat-value">{numberVi(m.today_liters)} L</div></div></div>
      <div className="stat"><div className="stat-icon"><ReceiptText size={22}/></div><div><div className="stat-label">Giao dịch trong tháng</div><div className="stat-value">{numberVi(m.month_transactions)}</div></div></div>
      <div className="stat"><div className="stat-icon"><Fuel size={22}/></div><div><div className="stat-label">Lít dầu đã châm tháng {monthLabel}</div><div className="stat-value">{numberVi(m.month_liters)} L</div></div></div>
      <div className="stat"><div className="stat-icon"><QrCodeIcon/></div><div><div className="stat-label">Đối tượng nhận dầu</div><div className="stat-value">{numberVi(m.active_consumers)}</div></div></div>
    </div>

    <div className="spacer" />
    <div className="dashboard-grid">
      <section className="card">
        <div className="card-header"><strong>Lượng dầu theo đối tượng · Tháng hiện tại</strong><div style={{fontSize:12,color:"#718095",marginTop:4}}>Tổng tháng: {numberVi(m.month_liters)} L</div></div>
        <div className="card-body">
          {breakdown.map(r=><div className="bar-row" key={String(r.name)}><div>{String(r.name)}</div><div className="bar-track"><div className="bar-fill" style={{width:`${Math.max(0,Number(r.liters))/max*100}%`}}/></div><strong style={{textAlign:"right",color:"#17466f"}}>{numberVi(r.liters)} L</strong></div>)}
        </div>
      </section>

      <section className="card">
        <div className="card-header" style={{display:"flex",justifyContent:"space-between",alignItems:"center"}}><strong>Giao dịch gần nhất</strong><Link href="/transactions" className="btn btn-secondary">Xem tất cả</Link></div>
        <div className="table-wrap"><table><thead><tr><th>Thời gian</th><th>Đối tượng</th><th>Người nhận</th><th>Số lít</th></tr></thead><tbody>
          {recent.map(r=><tr key={String(r.id)}><td>{formatDateTime(String(r.occurred_at))}</td><td>{String(r.consumer_name)}</td><td><strong>{String(r.full_name)}</strong><br/><span style={{fontSize:11,color:"#718095"}}>{String(r.home_unit)} · {String(r.employee_no)}</span></td><td><strong>{numberVi(r.effective_liters)} L</strong></td></tr>)}
          {!recent.length&&<tr><td colSpan={4} style={{textAlign:"center",color:"#718095"}}>Chưa có giao dịch.</td></tr>}
        </tbody></table></div>
      </section>
    </div>
  </>;
}

function QrCodeIcon(){return <span style={{fontSize:21,fontWeight:900,lineHeight:1}}>QR</span>}
