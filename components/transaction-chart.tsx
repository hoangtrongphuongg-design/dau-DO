import { BarChart3 } from "lucide-react";
import { numberVi } from "@/lib/utils";

type Point = {
  label: string;
  fullLabel: string;
  liters: number;
  transactions: number;
};

export function TransactionChart({ data, mode, subtitle: subtitleOverride }:{ data:Point[]; mode:"day"|"month"; subtitle?:string }) {
  const max = Math.max(...data.map(d=>d.liters), 1);
  const minWidth = mode === "day" ? Math.max(760, data.length * 34) : Math.max(620, data.length * 68);
  const title = mode === "day" ? "Lượng dầu theo ngày" : "Lượng dầu theo tháng";
  const subtitle = subtitleOverride ?? (mode === "day"
    ? "Khoảng lọc nằm trong cùng một tháng nên biểu đồ tự tổng hợp theo ngày."
    : "Khoảng lọc qua nhiều tháng nên biểu đồ tự tổng hợp theo tháng.");

  return <section className="card tx-chart-card">
    <div className="finance-section-title">
      <div><strong>{title}</strong><span>{subtitle}</span></div>
      <span className="tx-chart-unit"><BarChart3 size={16}/> Đơn vị: L</span>
    </div>
    <div className="tx-chart-scroll">
      <div className="tx-chart" style={{minWidth}}>
        <div className="tx-chart-gridlines" aria-hidden="true"/>
        <div className="tx-chart-bars">
          {data.map((d,i)=>{
            const pct=d.liters>0?Math.max((d.liters/max)*100,2.5):0;
            const tip=`${d.fullLabel}: ${numberVi(d.liters)} L · ${d.transactions} giao dịch`;
            return <div className="tx-bar-col" key={`${d.label}-${i}`} title={tip}>
              <div className="tx-bar-value">{mode==="month"&&d.liters>0?numberVi(d.liters):""}</div>
              <div className="tx-bar-track"><i style={{height:`${pct}%`}} aria-label={tip}/></div>
              <div className="tx-bar-label">{d.label}</div>
            </div>;
          })}
        </div>
      </div>
    </div>
    <div className="tx-chart-foot">Chạm hoặc rê chuột lên cột để xem tổng số lít và số giao dịch. Trên điện thoại có thể kéo ngang biểu đồ.</div>
  </section>;
}
