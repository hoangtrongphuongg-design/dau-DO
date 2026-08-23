"use client";

import { useMemo, useState } from "react";
import { BadgeDollarSign, Landmark } from "lucide-react";
import { ActionModal } from "@/components/ui/action-modal";
import { ConfirmModal } from "@/components/ui/confirm-modal";

function toNumber(v:string){
  const n=Number(v.replace(/\./g,"").replace(",","."));
  return Number.isFinite(n)?n:NaN;
}
function moneyInput(v:string){
  const digits=v.replace(/\D/g,"");
  return digits ? new Intl.NumberFormat("vi-VN").format(Number(digits)) : "";
}
function decimalMoneyInput(v:string){
  const compact=v.replace(/\s/g,"").replace(/\./g,"");
  const comma=compact.indexOf(",");
  const integerDigits=(comma>=0?compact.slice(0,comma):compact).replace(/\D/g,"");
  const decimalDigits=comma>=0?compact.slice(comma+1).replace(/\D/g,"").slice(0,2):"";
  const grouped=integerDigits?new Intl.NumberFormat("vi-VN").format(Number(integerDigits)):"";
  if(comma>=0)return `${grouped||"0"},${decimalDigits}`;
  return grouped;
}
function decimalVi(v:number){
  return new Intl.NumberFormat("vi-VN",{maximumFractionDigits:2}).format(v||0);
}

type Result={open:boolean;tone:"success"|"error";title:string;description:string};

export function FinanceActions({year,currentBudget,currentPrice,currentMonth}:{year:number;currentBudget:number;currentPrice:number;currentMonth:number}){
  const [budget,setBudget]=useState(currentBudget?new Intl.NumberFormat("vi-VN").format(currentBudget):"");
  const [budgetNote,setBudgetNote]=useState("");
  const [month,setMonth]=useState(currentMonth);
  const [price,setPrice]=useState(currentPrice?decimalVi(currentPrice):"");
  const [priceNote,setPriceNote]=useState("");
  const [pending,setPending]=useState<"budget"|"price"|null>(null);
  const [loading,setLoading]=useState(false);
  const [result,setResult]=useState<Result>({open:false,tone:"success",title:"",description:""});
  const budgetNumber=useMemo(()=>toNumber(budget),[budget]);
  const priceNumber=useMemo(()=>toNumber(price),[price]);

  function ask(type:"budget"|"price"){
    if(type==="budget" && !(budgetNumber>=0)){setResult({open:true,tone:"error",title:"Ngân sách chưa hợp lệ",description:"Nhập tổng ngân sách năm bằng số tiền hợp lệ."});return;}
    if(type==="price" && !(priceNumber>0)){setResult({open:true,tone:"error",title:"Đơn giá chưa hợp lệ",description:"Đơn giá dầu phải lớn hơn 0 đồng/lít."});return;}
    setPending(type);
  }
  async function submit(){
    if(!pending)return;
    setLoading(true);
    try{
      const payload=pending==="budget"
        ? {type:"budget",year,amount:budgetNumber,note:budgetNote}
        : {type:"price",year,month,price:priceNumber,note:priceNote};
      const r=await fetch("/api/admin/finance",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(payload)});
      const d=await r.json().catch(()=>({}));
      setPending(null);
      if(!r.ok){setResult({open:true,tone:"error",title:"Không thể áp dụng",description:d.error||"Vui lòng thử lại."});return;}
      setResult({open:true,tone:"success",title:pending==="budget"?"Đã áp dụng ngân sách":"Đã áp giá tháng",description:d.message||"Dữ liệu đã được cập nhật."});
    }catch{setPending(null);setResult({open:true,tone:"error",title:"Không kết nối được máy chủ",description:"Vui lòng thử lại."});}
    finally{setLoading(false);}
  }

  return <>
    <div className="finance-control-grid">
      <section className="card finance-control-card">
        <div className="finance-control-title"><span className="finance-control-icon"><Landmark size={20}/></span><div><strong>Ngân sách năm {year}</strong><span>Admin nhập tổng quỹ dầu được phân bổ cho cả năm.</span></div></div>
        <label className="label">Tổng ngân sách năm (đ)</label>
        <input className="input finance-money-input" inputMode="numeric" value={budget} onChange={e=>setBudget(moneyInput(e.target.value))} placeholder="Ví dụ: 850.000.000"/>
        <label className="label" style={{marginTop:12}}>Ghi chú</label>
        <input className="input" value={budgetNote} onChange={e=>setBudgetNote(e.target.value)} placeholder="Không bắt buộc" maxLength={500}/>
        <button className="btn btn-primary" style={{width:"100%",marginTop:14}} type="button" onClick={()=>ask("budget")}>Áp dụng ngân sách</button>
      </section>

      <section className="card finance-control-card">
        <div className="finance-control-title"><span className="finance-control-icon"><BadgeDollarSign size={20}/></span><div><strong>Áp giá tháng</strong><span>Không nhập tháng mới thì tự kế thừa giá gần nhất trước đó.</span></div></div>
        <div className="form-grid">
          <div><label className="label">Tháng áp dụng</label><select className="select" value={month} onChange={e=>setMonth(Number(e.target.value))}>{Array.from({length:12},(_,i)=><option key={i+1} value={i+1}>Tháng {String(i+1).padStart(2,"0")}/{year}</option>)}</select></div>
          <div><label className="label">Đơn giá (đ/L)</label><input className="input finance-money-input" inputMode="decimal" value={price} onChange={e=>setPrice(decimalMoneyInput(e.target.value))} placeholder="Ví dụ: 23.123,93"/></div>
        </div>
        <label className="label" style={{marginTop:12}}>Ghi chú</label>
        <input className="input" value={priceNote} onChange={e=>setPriceNote(e.target.value)} placeholder="Không bắt buộc" maxLength={500}/>
        <button className="btn btn-primary" style={{width:"100%",marginTop:14}} type="button" onClick={()=>ask("price")}>Áp giá tháng</button>
      </section>
    </div>

    <ConfirmModal open={pending!==null} title={pending==="budget"?`Áp dụng ngân sách năm ${year}?`:`Áp giá tháng ${String(month).padStart(2,"0")}/${year}?`} description={pending==="budget"?`Tổng ngân sách sẽ là ${Number.isFinite(budgetNumber)?new Intl.NumberFormat("vi-VN").format(budgetNumber):0} đ.`:`Đơn giá sẽ là ${Number.isFinite(priceNumber)?decimalVi(priceNumber):0} đ/L.`} confirmLabel="Áp dụng" loading={loading} onCancel={()=>setPending(null)} onConfirm={submit}/>
    <ActionModal open={result.open} tone={result.tone} title={result.title} description={result.description} onClose={()=>{const ok=result.tone==="success";setResult(r=>({...r,open:false}));if(ok)window.location.reload();}}/>
  </>;
}
