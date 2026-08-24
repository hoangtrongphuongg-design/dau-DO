import Link from "next/link";
import { Banknote, CircleDollarSign, Droplet, Landmark, TrendingUp, WalletCards } from "lucide-react";
import { sql } from "@/lib/db";
import { numberVi } from "@/lib/utils";
import { FinanceActions } from "@/components/finance-actions";
import { FinanceYearSelect } from "@/components/finance-year-select";

function one(v:string|string[]|undefined){return Array.isArray(v)?v[0]:v||"";}
function currentYearVN(){return Number(new Intl.DateTimeFormat("en-US",{timeZone:"Asia/Ho_Chi_Minh",year:"numeric"}).format(new Date()));}
function currentMonthVN(){return Number(new Intl.DateTimeFormat("en-US",{timeZone:"Asia/Ho_Chi_Minh",month:"numeric"}).format(new Date()));}
function money(v:number|string){return `${new Intl.NumberFormat("vi-VN",{maximumFractionDigits:2}).format(Number(v||0))} đ`;}
function priceVi(v:number|string){return new Intl.NumberFormat("vi-VN",{maximumFractionDigits:2}).format(Number(v||0));}

function MonthlyCostChart({rows}:{rows:Array<{month:number;cost:number;liters:number;price:number}>}){
  const w=760,h=260,padLeft=52,padRight=18,padTop=20,padBottom=38;
  const plotW=w-padLeft-padRight, plotH=h-padTop-padBottom;
  const maxCost=Math.max(...rows.map(r=>r.cost),1);
  const niceMax=Math.ceil(maxCost/10_000_000)*10_000_000 || 1;
  const y=(v:number)=>padTop+plotH-(v/niceMax)*plotH;
  const slot=plotW/12;
  const barW=Math.min(34,slot*0.62);
  const compact=(v:number)=>{
    if(v>=1_000_000_000)return `${numberVi(v/1_000_000_000)} tỷ`;
    if(v>=1_000_000)return `${numberVi(v/1_000_000)} tr`;
    if(v>=1_000)return `${numberVi(v/1_000)} k`;
    return numberVi(v);
  };
  return <div className="finance-chart-wrap"><svg viewBox={`0 0 ${w} ${h}`} role="img" aria-label="Biểu đồ cột chi phí sử dụng dầu theo tháng">
    {[0,.25,.5,.75,1].map((f,i)=>{const value=niceMax*f;const yy=y(value);return <g key={i}><line x1={padLeft} x2={w-padRight} y1={yy} y2={yy} className="chart-grid-line"/><text x={padLeft-8} y={yy+4} textAnchor="end" className="chart-y-label">{compact(value)}</text></g>})}
    {rows.map((r,i)=>{const cx=padLeft+slot*i+slot/2;const top=y(r.cost);const height=Math.max(r.cost>0?3:0,padTop+plotH-top);return <g key={r.month} className="monthly-cost-bar-group">
      <rect x={cx-barW/2} y={r.cost>0?top:padTop+plotH} width={barW} height={height} rx="5" className="monthly-cost-bar"><title>{`Tháng ${String(r.month).padStart(2,"0")}: ${money(r.cost)} · ${numberVi(r.liters)} L · ${r.price?priceVi(r.price)+' đ/L':'Chưa có đơn giá'}`}</title></rect>
      <text x={cx} y={h-12} textAnchor="middle" className="chart-label">{String(r.month).padStart(2,"0")}</text>
    </g>})}
  </svg></div>;
}

export default async function FinancePage({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}){
  const q=await searchParams;
  const parsed=Number(one(q.year));
  const year=Number.isInteger(parsed)&&parsed>=2020&&parsed<=2100?parsed:currentYearVN();
  const xsc=await sql`SELECT id FROM units WHERE code='XSC' LIMIT 1`;
  const unitId=xsc.length?String(xsc[0].id):null;
  if(!unitId) return <div className="alert alert-error">Không tìm thấy đơn vị XSC trong database.</div>;

  const budgetRows=await sql`SELECT amount,note,updated_at FROM annual_fuel_budgets WHERE unit_id=${unitId}::uuid AND budget_year=${year} LIMIT 1`;
  const start=`${year}-01-01`, end=`${year}-12-01`;
  const monthly=await sql`
    WITH months AS (
      SELECT generate_series(${start}::date, ${end}::date, interval '1 month')::date AS month_start
    ), liters AS (
      SELECT date_trunc('month', occurred_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date AS month_start,
             COALESCE(sum(effective_liters),0) AS liters
      FROM fuel_transactions_effective
      WHERE consumer_owner_unit_id=${unitId}::uuid
        AND (occurred_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date >= ${start}::date
        AND (occurred_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date < (${end}::date + interval '1 month')
      GROUP BY 1
    )
    SELECT extract(month from m.month_start)::int AS month,
           m.month_start,
           COALESCE(l.liters,0) AS liters,
           COALESCE((
             SELECT p.price_per_liter FROM monthly_fuel_prices p
             WHERE p.unit_id=${unitId}::uuid AND p.effective_month <= m.month_start
             ORDER BY p.effective_month DESC LIMIT 1
           ),0) AS price,
           EXISTS(SELECT 1 FROM monthly_fuel_prices p2 WHERE p2.unit_id=${unitId}::uuid AND p2.effective_month=m.month_start) AS explicit_price
    FROM months m LEFT JOIN liters l USING(month_start)
    ORDER BY m.month_start
  `;
  const history=await sql`
    SELECT p.effective_month,p.price_per_liter,p.updated_at,u.username
    FROM monthly_fuel_prices p LEFT JOIN admin_users u ON u.id=p.updated_by
    WHERE p.unit_id=${unitId}::uuid AND extract(year from p.effective_month)=${year}
    ORDER BY p.effective_month DESC
  `;

  const budget=Number(budgetRows[0]?.amount||0);
  let cumulative=0;
  const rows=monthly.map(r=>{
    const liters=Number(r.liters||0), price=Number(r.price||0), cost=liters*price;
    cumulative+=cost;
    return {month:Number(r.month),liters,price,cost,cumulative,percent:budget>0?cumulative/budget*100:0,explicit:Boolean(r.explicit_price)};
  });
  const totalLiters=rows.reduce((s,r)=>s+r.liters,0);
  const used=cumulative;
  const remaining=Math.max(budget-used,0);
  const usedPct=budget>0?used/budget*100:0;
  const nowYear=currentYearVN();
  const selectedMonth=year===nowYear?Math.min(currentMonthVN(),12):(year<nowYear?12:1);
  const currentPrice=rows[selectedMonth-1]?.price||0;

  return <>
    <div className="finance-head">
      <div><h1 className="page-title">Báo cáo chi phí sử dụng dầu</h1><div className="page-subtitle">Theo dõi ngân sách, đơn giá và chi phí lũy kế của Xưởng Sửa chữa. Chỉ Admin được xem và cập nhật.</div></div>
      <FinanceYearSelect year={year} years={Array.from({length:7},(_,i)=>currentYearVN()-3+i)}/>
    </div>

    <div className="finance-kpis">
      <div className="finance-kpi"><span className="finance-kpi-icon blue"><Landmark size={22}/></span><div><span>Tổng ngân sách năm</span><strong>{money(budget)}</strong><small>{budget?`Đã áp dụng cho năm ${year}`:"Chưa nhập ngân sách"}</small></div></div>
      <div className="finance-kpi"><span className="finance-kpi-icon green"><TrendingUp size={22}/></span><div><span>Đã sử dụng (lũy kế)</span><strong className="green-text">{money(used)}</strong><small>{numberVi(usedPct)}% ngân sách</small><div className="finance-progress"><i style={{width:`${Math.min(usedPct,100)}%`}}/></div></div></div>
      <div className="finance-kpi"><span className="finance-kpi-icon orange"><WalletCards size={22}/></span><div><span>Còn lại</span><strong className="orange-text">{money(remaining)}</strong><small>{budget?`${numberVi(Math.max(100-usedPct,0))}% ngân sách còn lại`:"Chưa có ngân sách"}</small></div></div>
      <div className="finance-kpi"><span className="finance-kpi-icon violet"><Droplet size={22}/></span><div><span>Tổng số lít lũy kế</span><strong className="violet-text">{numberVi(totalLiters)} L</strong><small>{rows.filter(r=>r.liters>0).length} tháng có phát sinh</small></div></div>
    </div>

    <div className="finance-main-grid">
      <section className="card finance-chart-card">
        <div className="finance-section-title"><div><strong>Chi phí sử dụng dầu theo tháng</strong><span>So sánh chi phí phát sinh từng tháng trong năm đang chọn.</span></div><span>Đơn vị: đồng</span></div>
        <MonthlyCostChart rows={rows.map(r=>({month:r.month,cost:r.cost,liters:r.liters,price:r.price}))}/>
        <div className="finance-chart-legend"><span><i className="legend-bar"/>Chi phí từng tháng</span></div>
      </section>

      <section className="card finance-budget-info">
        <div className="finance-section-title"><div><strong>Thông tin ngân sách năm {year}</strong><span>Giá trị hiện đang áp dụng.</span></div></div>
        <div className="finance-info-row"><span>Tổng ngân sách</span><strong>{money(budget)}</strong></div>
        <div className="finance-info-row"><span>Đã sử dụng</span><strong>{money(used)}</strong></div>
        <div className="finance-info-row"><span>Còn lại</span><strong>{money(remaining)}</strong></div>
        <div className="finance-info-row"><span>Tỷ lệ sử dụng</span><strong>{numberVi(usedPct)}%</strong></div>
        <div className="finance-info-row"><span>Ghi chú</span><strong>{String(budgetRows[0]?.note||"-")}</strong></div>
      </section>
    </div>

    <div className="spacer"/>
    <FinanceActions year={year} currentBudget={budget} currentPrice={currentPrice} currentMonth={selectedMonth}/>

    <div className="spacer"/>
    <div className="finance-detail-grid">
      <section className="card">
        <div className="finance-section-title"><div><strong>Chi tiết chi phí theo tháng</strong><span>Tháng không nhập giá mới sẽ dùng giá gần nhất trước đó.</span></div></div>
        <div className="table-wrap"><table><thead><tr><th>Tháng</th><th>Số lít</th><th>Đơn giá</th><th>Chi phí tháng</th><th>Chi phí lũy kế</th><th>% NS đã dùng</th></tr></thead><tbody>
          {rows.map(r=><tr key={r.month} className={r.month===selectedMonth?"finance-current-row":""}><td><strong>{String(r.month).padStart(2,"0")}/{year}</strong>{!r.explicit&&r.price>0?<div className="price-inherited">Kế thừa</div>:null}</td><td>{numberVi(r.liters)} L</td><td>{r.price?priceVi(r.price):"-"} {r.price?"đ/L":""}</td><td>{money(r.cost)}</td><td><strong>{money(r.cumulative)}</strong></td><td>{budget?`${numberVi(r.percent)}%`:'-'}</td></tr>)}
        </tbody></table></div>
      </section>

      <section className="card">
        <div className="finance-section-title"><div><strong>Lịch sử đơn giá năm {year}</strong><span>Chỉ hiển thị các tháng Admin chủ động áp giá.</span></div><CircleDollarSign size={21}/></div>
        <div className="table-wrap"><table><thead><tr><th>Tháng</th><th>Đơn giá</th><th>Admin</th></tr></thead><tbody>
          {history.map(r=><tr key={String(r.effective_month)}><td>{new Intl.DateTimeFormat("vi-VN",{timeZone:"UTC",month:"2-digit",year:"numeric"}).format(new Date(String(r.effective_month)))}</td><td><strong>{priceVi(Number(r.price_per_liter))} đ/L</strong></td><td>{String(r.username||"Admin")}</td></tr>)}
          {!history.length&&<tr><td colSpan={3} style={{textAlign:"center",color:"#718095"}}>Chưa có đơn giá nào được nhập trong năm.</td></tr>}
        </tbody></table></div>
        <div className="finance-note"><Banknote size={17}/><span>Chi phí giao dịch được tính theo tháng phát sinh thực tế. Khi tháng sau chưa có giá mới, hệ thống tự dùng đơn giá gần nhất trước đó.</span></div>
      </section>
    </div>

    <div className="spacer"/>
    <div className="actions"><Link href="/reports" className="btn btn-secondary">Xuất báo cáo giao dịch Excel</Link></div>
  </>;
}
