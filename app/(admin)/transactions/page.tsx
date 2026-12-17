import Link from "next/link";
import { Droplet, ReceiptText, Trophy } from "lucide-react";
import { sql } from "@/lib/db";
import { formatDateTime } from "@/lib/time";
import { numberVi } from "@/lib/utils";
import { ManualTransactionDialog } from "@/components/manual-transaction-dialog";
import { ExcelImportDialog } from "@/components/excel-import-dialog";
import { TransactionChart } from "@/components/transaction-chart";
import { TransactionYearSelect } from "@/components/transaction-year-select";

function one(v: string|string[]|undefined) { return Array.isArray(v) ? v[0] : v || ""; }
function dateParam(v:string){return /^\d{4}-\d{2}-\d{2}$/.test(v)?v:"";}
function uuidParam(v:string){return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(v)?v:"";}
function isHistorical(reason:unknown){return /cập nhật lịch sử bởi admin/i.test(String(reason||""));}
function sourceBadge(entryMethod:unknown, manualReason:unknown){
  if(String(entryMethod)!=="admin_manual") return <span className="badge">Quét QR</span>;
  if(isHistorical(manualReason)) return <span className="badge badge-history">Lịch sử</span>;
  return <span className="badge badge-warn">Admin bổ sung</span>;
}
function currentYearVN(){return Number(new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Ho_Chi_Minh",year:"numeric"}).format(new Date()));}
function yearParam(v:string){return v==="all"?"all":/^\d{4}$/.test(v)&&Number(v)>=2000&&Number(v)<=2100?v:"";}
function sameMonth(from:string,to:string){return Boolean(from&&to&&from.slice(0,7)===to.slice(0,7)&&from<=to);}
function monthKey(v:string){return v.slice(0,7);}
function dayKey(v:string){return v.slice(0,10);}
function formatDayLabel(key:string){const [y,m,d]=key.split("-");return {label:d,fullLabel:`${d}/${m}/${y}`};}
function formatMonthLabel(key:string){const [y,m]=key.split("-");return {label:`${m}/${y}`,fullLabel:`Tháng ${m}/${y}`};}
function addDays(key:string,days:number){const d=new Date(`${key}T00:00:00Z`);d.setUTCDate(d.getUTCDate()+days);return d.toISOString().slice(0,10);}
function addMonths(key:string,months:number){const d=new Date(`${key}-01T00:00:00Z`);d.setUTCMonth(d.getUTCMonth()+months);return d.toISOString().slice(0,7);}

type AggRow={bucket:string;liters:number;transactions:number};
function fillChart(raw:AggRow[],mode:"day"|"month",from:string,to:string){
  const byKey=new Map(raw.map(r=>[mode==="day"?dayKey(r.bucket):monthKey(r.bucket),r]));
  const out:Array<{label:string;fullLabel:string;liters:number;transactions:number}>=[];
  if(mode==="day"&&from&&to&&from<=to){
    for(let key=from;key<=to;key=addDays(key,1)){
      const row=byKey.get(key);const f=formatDayLabel(key);
      out.push({...f,liters:Number(row?.liters||0),transactions:Number(row?.transactions||0)});
    }
    return out;
  }
  if(mode==="month"&&from&&to&&from<=to){
    const end=monthKey(to);
    for(let key=monthKey(from);key<=end;key=addMonths(key,1)){
      const row=byKey.get(key);const f=formatMonthLabel(key);
      out.push({...f,liters:Number(row?.liters||0),transactions:Number(row?.transactions||0)});
    }
    return out;
  }
  return raw.map(r=>{
    const key=mode==="day"?dayKey(r.bucket):monthKey(r.bucket);
    const f=mode==="day"?formatDayLabel(key):formatMonthLabel(key);
    return {...f,liters:Number(r.liters||0),transactions:Number(r.transactions||0)};
  });
}

export default async function TransactionsPage({ searchParams }: { searchParams: Promise<Record<string,string|string[]|undefined>> }) {
  const q = await searchParams;
  const fromParam = dateParam(one(q.from)), toParam = dateParam(one(q.to));
  const thisYear = currentYearVN();
  // Mặc định xem năm hiện tại. Nhập Từ ngày/Đến ngày thì lọc theo khoảng ngày; chọn "Tất cả các năm" thì bỏ giới hạn năm.
  const yearSel = fromParam||toParam ? "" : (yearParam(one(q.year)) || String(thisYear));
  const year = /^\d{4}$/.test(yearSel) ? Number(yearSel) : 0;
  const from = year ? `${year}-01-01` : fromParam, to = year ? `${year}-12-31` : toParam;
  const scopeLabel = year ? `năm ${year}` : yearSel==="all" ? "tất cả các năm" : "khoảng lọc";
  const consumer = uuidParam(one(q.consumer)), employee = one(q.employee).slice(0,120);
  const chartMode:"day"|"month"=sameMonth(from,to)?"day":"month";

  const chartPromise = chartMode==="day" ? sql`
    SELECT (t.occurred_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date::text AS bucket,
           count(*)::int AS transactions,
           COALESCE(sum(CASE WHEN latest.action='void' THEN 0::numeric WHEN latest.action='correct' THEN latest.corrected_liters ELSE t.liters END),0) AS liters
    FROM fuel_transactions t
    LEFT JOIN LATERAL (
      SELECT a.action,a.corrected_liters FROM fuel_transaction_adjustments a
      WHERE a.transaction_id=t.id ORDER BY a.created_at DESC,a.id DESC LIMIT 1
    ) latest ON true
    JOIN employees e ON e.id=t.receiver_employee_id
    JOIN fuel_consumers c ON c.id=t.consumer_id
    WHERE (${from || null}::date IS NULL OR (t.occurred_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date >= ${from || null}::date)
      AND (${to || null}::date IS NULL OR (t.occurred_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date <= ${to || null}::date)
      AND (${consumer || null}::uuid IS NULL OR c.id = ${consumer || null}::uuid)
      AND (${employee || ""} = '' OR e.employee_no ILIKE ${"%"+employee+"%"} OR e.full_name ILIKE ${"%"+employee+"%"})
    GROUP BY 1 ORDER BY 1
  ` : sql`
    SELECT date_trunc('month',t.occurred_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date::text AS bucket,
           count(*)::int AS transactions,
           COALESCE(sum(CASE WHEN latest.action='void' THEN 0::numeric WHEN latest.action='correct' THEN latest.corrected_liters ELSE t.liters END),0) AS liters
    FROM fuel_transactions t
    LEFT JOIN LATERAL (
      SELECT a.action,a.corrected_liters FROM fuel_transaction_adjustments a
      WHERE a.transaction_id=t.id ORDER BY a.created_at DESC,a.id DESC LIMIT 1
    ) latest ON true
    JOIN employees e ON e.id=t.receiver_employee_id
    JOIN fuel_consumers c ON c.id=t.consumer_id
    WHERE (${from || null}::date IS NULL OR (t.occurred_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date >= ${from || null}::date)
      AND (${to || null}::date IS NULL OR (t.occurred_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date <= ${to || null}::date)
      AND (${consumer || null}::uuid IS NULL OR c.id = ${consumer || null}::uuid)
      AND (${employee || ""} = '' OR e.employee_no ILIKE ${"%"+employee+"%"} OR e.full_name ILIKE ${"%"+employee+"%"})
    GROUP BY 1 ORDER BY 1
  `;

  const [consumers, employees, rows, consumerStats, chartRaw, yearRange] = await Promise.all([
    sql`SELECT id, name, requires_work_area FROM fuel_consumers WHERE active=true ORDER BY name`,
    sql`SELECT e.employee_no,e.full_name,u.code AS unit_code FROM employees e JOIN units u ON u.id=e.unit_id WHERE e.active=true ORDER BY e.full_name`,
    sql`
      SELECT
        t.id,
        CASE WHEN latest.action='void' THEN 0::numeric WHEN latest.action='correct' THEN latest.corrected_liters ELSE t.liters END AS effective_liters,
        COALESCE(latest.action,'original') AS effective_status,
        t.occurred_at,t.work_area,t.note,t.entry_method,t.manual_reason,
        e.employee_no,e.full_name,hu.code AS home_unit,c.id AS consumer_id,c.name AS consumer_name
      FROM fuel_transactions t
      LEFT JOIN LATERAL (
        SELECT a.action,a.corrected_liters,a.reason,a.created_at FROM fuel_transaction_adjustments a
        WHERE a.transaction_id=t.id ORDER BY a.created_at DESC,a.id DESC LIMIT 1
      ) latest ON true
      JOIN employees e ON e.id=t.receiver_employee_id
      JOIN units hu ON hu.id=t.receiver_home_unit_id
      JOIN fuel_consumers c ON c.id=t.consumer_id
      WHERE (${from || null}::date IS NULL OR (t.occurred_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date >= ${from || null}::date)
        AND (${to || null}::date IS NULL OR (t.occurred_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date <= ${to || null}::date)
        AND (${consumer || null}::uuid IS NULL OR c.id = ${consumer || null}::uuid)
        AND (${employee || ""} = '' OR e.employee_no ILIKE ${"%"+employee+"%"} OR e.full_name ILIKE ${"%"+employee+"%"})
      ORDER BY t.occurred_at DESC,t.created_at DESC LIMIT 1000
    `,
    sql`
      SELECT c.id,c.name,count(*)::int AS transactions,
             COALESCE(sum(CASE WHEN latest.action='void' THEN 0::numeric WHEN latest.action='correct' THEN latest.corrected_liters ELSE t.liters END),0) AS liters
      FROM fuel_transactions t
      LEFT JOIN LATERAL (
        SELECT a.action,a.corrected_liters FROM fuel_transaction_adjustments a
        WHERE a.transaction_id=t.id ORDER BY a.created_at DESC,a.id DESC LIMIT 1
      ) latest ON true
      JOIN employees e ON e.id=t.receiver_employee_id
      JOIN fuel_consumers c ON c.id=t.consumer_id
      WHERE (${from || null}::date IS NULL OR (t.occurred_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date >= ${from || null}::date)
        AND (${to || null}::date IS NULL OR (t.occurred_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date <= ${to || null}::date)
        AND (${consumer || null}::uuid IS NULL OR c.id = ${consumer || null}::uuid)
        AND (${employee || ""} = '' OR e.employee_no ILIKE ${"%"+employee+"%"} OR e.full_name ILIKE ${"%"+employee+"%"})
      GROUP BY c.id,c.name ORDER BY liters DESC,c.name
    `,
    chartPromise,
    sql`SELECT EXTRACT(YEAR FROM min(occurred_at AT TIME ZONE 'Asia/Ho_Chi_Minh'))::int AS min_year FROM fuel_transactions`,
  ]);
  const minYear=Math.min(Number(yearRange[0]?.min_year||thisYear),thisYear);
  const years:number[]=[];for(let y=thisYear;y>=minYear;y--)years.push(y);
  if(year&&!years.includes(year))years.push(year);

  const transactionCount=consumerStats.reduce((s,r)=>s+Number(r.transactions||0),0);
  const total=consumerStats.reduce((s,r)=>s+Number(r.liters||0),0);
  const top=consumerStats.find(r=>Number(r.liters||0)>0);
  const chartData=fillChart(chartRaw.map(r=>({bucket:String(r.bucket),liters:Number(r.liters||0),transactions:Number(r.transactions||0)})),chartMode,from,to);

  return <>
    <div className="page-head"><div style={{display:"flex",justifyContent:"space-between",gap:16,alignItems:"center",flexWrap:"wrap",position:"relative",zIndex:2}}><div><h1 className="page-title">Giao dịch dầu</h1><div className="page-subtitle">Một giao dịch đồng thời thể hiện XSC nhận dầu từ bồn Xưởng Clinker và sử dụng ngay cho đúng xe, thiết bị hoặc mục đích công việc.</div></div><div className="page-head-actions"><ExcelImportDialog consumers={consumers.map(c=>({id:String(c.id),name:String(c.name)}))}/><ManualTransactionDialog consumers={consumers.map(c=>({id:String(c.id),name:String(c.name),requires_work_area:Boolean(c.requires_work_area)}))} employees={employees.map(e=>({employee_no:String(e.employee_no),full_name:String(e.full_name),unit_code:String(e.unit_code)}))}/></div></div></div>

    <form className="card card-body" method="get"><div className="form-grid">
      <div><label className="label" htmlFor="tx-year">Năm</label><TransactionYearSelect years={years} value={yearSel}/><div className="field-hint">Mặc định năm hiện tại. Nhập Từ ngày/Đến ngày nếu muốn xem khoảng khác.</div></div>
      <div className="tx-date-range"><div><label className="label" htmlFor="tx-from">Từ ngày</label><input id="tx-from" className="input" type="date" name="from" defaultValue={fromParam}/></div>
      <div><label className="label" htmlFor="tx-to">Đến ngày</label><input id="tx-to" className="input" type="date" name="to" defaultValue={toParam}/></div></div>
      <div><label className="label">Đối tượng</label><select className="select" name="consumer" defaultValue={consumer}><option value="">Tất cả</option>{consumers.map(c=><option key={String(c.id)} value={String(c.id)}>{String(c.name)}</option>)}</select></div>
      <div><label className="label">SDB / Họ tên</label><input className="input" name="employee" defaultValue={employee} placeholder="Nhập SDB hoặc họ tên"/></div>
    </div><div className="spacer"/><div className="actions"><button className="btn btn-primary">Lọc dữ liệu</button><Link href="/transactions" className="btn btn-secondary">Xóa lọc</Link></div></form>

    <div className="spacer"/>
    <div className="tx-kpis">
      <div className="stat"><div className="stat-icon"><ReceiptText size={21}/></div><div><div className="stat-label">Tổng giao dịch {year?`năm ${year}`:""}</div><div className="stat-value">{numberVi(transactionCount)}</div><div className="tx-kpi-note">Theo {scopeLabel}{consumer||employee?" (có lọc thêm)":""}</div></div></div>
      <div className="stat"><div className="stat-icon"><Droplet size={21}/></div><div><div className="stat-label">Tổng số lít {year?`năm ${year}`:""}</div><div className="stat-value">{numberVi(total)} L</div><div className="tx-kpi-note">Số lít hiệu lực theo {scopeLabel}</div></div></div>
      <div className="stat"><div className="stat-icon"><Trophy size={21}/></div><div className="tx-kpi-grow"><div className="stat-label">Đối tượng sử dụng nhiều nhất</div><div className="tx-kpi-name">{top?String(top.name):"Chưa có dữ liệu"}</div><div className="tx-kpi-note">{top?`${numberVi(top.liters)} L trong ${scopeLabel}`:"-"}</div></div></div>
    </div>
    <div className="spacer"/>

    <TransactionChart data={chartData} mode={chartMode} subtitle={year?`Tổng hợp theo tháng trong năm ${year}. Chọn năm khác ở bộ lọc phía trên.`:undefined}/>
    <div className="spacer"/>

    <section className="card"><div className="table-wrap"><table className="tx-table"><thead><tr><th>Thời gian</th><th>CBCNV</th><th>Đơn vị</th><th className="tx-col-consumer">Đối tượng</th><th>Khu vực</th><th className="tx-col-num">Số lít</th><th>Nguồn nhập</th><th>Trạng thái</th><th><span className="sr-only">Thao tác</span></th></tr></thead><tbody>
      {rows.map(r=><tr key={String(r.id)}><td className="tx-nowrap">{formatDateTime(String(r.occurred_at))}</td><td className="tx-nowrap"><strong>{String(r.full_name)}</strong><span className="tx-sub">{String(r.employee_no)}</span></td><td className="tx-nowrap">{String(r.home_unit)}</td><td className="tx-col-consumer">{String(r.consumer_name)}</td><td>{String(r.work_area || "-")}</td><td className="tx-col-num tx-nowrap"><strong>{numberVi(r.effective_liters)} L</strong></td><td>{sourceBadge(r.entry_method,r.manual_reason)}</td><td>{String(r.effective_status)==="void"?<span className="badge badge-danger">Đã hủy</span>:String(r.effective_status)==="correct"?<span className="badge badge-warn">Đã điều chỉnh</span>:<span className="badge badge-ok">Hợp lệ</span>}</td><td className="tx-nowrap"><Link className="btn btn-secondary tx-detail-btn" href={`/transactions/${String(r.id)}`}>Chi tiết</Link></td></tr>)}
      {!rows.length&&<tr><td colSpan={9} style={{textAlign:"center",color:"#718095",padding:"28px 16px"}}>Chưa có giao dịch phù hợp với bộ lọc.</td></tr>}
    </tbody></table></div>{transactionCount>rows.length&&<div className="tx-list-limit">Bảng đang hiển thị 1.000 giao dịch mới nhất; các KPI và biểu đồ vẫn tính trên toàn bộ dữ liệu phù hợp bộ lọc.</div>}</section>
  </>;
}
