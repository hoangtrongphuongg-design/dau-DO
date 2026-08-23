"use client";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function AdjustmentForm({ transactionId, currentLiters }: { transactionId:string; currentLiters:number }) {
  const [action,setAction]=useState<"correct"|"void">("correct"); const [liters,setLiters]=useState(String(currentLiters)); const [reason,setReason]=useState(""); const [error,setError]=useState(""); const [loading,setLoading]=useState(false);
  async function submit(e:React.FormEvent){e.preventDefault();setError("");setLoading(true);const r=await fetch(`/api/admin/transactions/${transactionId}/adjust`,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({action,corrected_liters:action==="correct"?liters:null,reason})});const d=await r.json().catch(()=>({}));setLoading(false);if(!r.ok){setError(d.error||"Không thể lưu");return;}window.location.reload();}
  return <form className="card card-body" onSubmit={submit}><h3 style={{ marginTop:0 }}>Điều chỉnh / hủy giao dịch</h3><div className="form-grid"><div><label className="label">Hành động</label><select className="select" value={action} onChange={e=>setAction(e.target.value as any)}><option value="correct">Sửa số lít</option><option value="void">Hủy giao dịch</option></select></div>{action==="correct"&&<div><label className="label">Số lít đúng</label><Input value={liters} onChange={e=>setLiters(e.target.value)} inputMode="decimal" required/></div>}<div style={{ gridColumn:"1/-1" }}><label className="label">Lý do *</label><textarea className="textarea" rows={3} value={reason} onChange={e=>setReason(e.target.value)} required/></div></div>{error&&<><div className="spacer"/><div className="alert alert-error">{error}</div></>}<div className="spacer"/><Button variant={action==="void"?"danger":"primary"} disabled={loading}>{loading?"Đang lưu...":action==="void"?"Xác nhận hủy":"Lưu điều chỉnh"}</Button></form>;
}
