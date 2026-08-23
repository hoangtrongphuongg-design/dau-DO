"use client";

import { useState } from "react";
import { AlertTriangle } from "lucide-react";
import { Input } from "@/components/ui/input";
import { ActionModal } from "@/components/ui/action-modal";
import { ConfirmModal } from "@/components/ui/confirm-modal";

export function AdjustmentForm({ transactionId, currentLiters }: { transactionId:string; currentLiters:number }) {
  const [action,setAction]=useState<"correct"|"void">("correct");
  const [liters,setLiters]=useState(String(currentLiters));
  const [reason,setReason]=useState("");
  const [loading,setLoading]=useState(false);
  const [confirm,setConfirm]=useState(false);
  const [result,setResult]=useState<{open:boolean;tone:"success"|"error";title:string;description:string}>({open:false,tone:"success",title:"",description:""});

  function validateAndConfirm(e:React.FormEvent){
    e.preventDefault();
    if(!reason.trim()){setResult({open:true,tone:"error",title:"Thiếu lý do",description:"Bắt buộc nhập lý do điều chỉnh hoặc hủy giao dịch."});return;}
    if(action==="correct"&&!(Number(String(liters).replace(",","."))>0)){setResult({open:true,tone:"error",title:"Số lít chưa hợp lệ",description:"Số lít đúng phải lớn hơn 0."});return;}
    setConfirm(true);
  }

  async function submit(){
    setLoading(true);
    try {
      const r=await fetch(`/api/admin/transactions/${transactionId}/adjust`,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({action,corrected_liters:action==="correct"?liters:null,reason})});
      const d=await r.json().catch(()=>({}));
      setConfirm(false);
      if(!r.ok){setResult({open:true,tone:"error",title:"Không thể lưu điều chỉnh",description:d.error||"Vui lòng thử lại."});return;}
      setResult({open:true,tone:"success",title:action==="void"?"Đã hủy giao dịch":"Đã điều chỉnh giao dịch",description:"Bản ghi gốc vẫn được giữ để phục vụ kiểm tra lịch sử."});
    } catch {setConfirm(false);setResult({open:true,tone:"error",title:"Không kết nối được máy chủ",description:"Vui lòng thử lại."});}
    finally {setLoading(false);}
  }

  return <>
    <form className="card card-body" onSubmit={validateAndConfirm}>
      <h3 style={{marginTop:0,display:"flex",gap:9,alignItems:"center",color:"#16456f"}}><AlertTriangle size={20}/>Điều chỉnh / hủy giao dịch</h3>
      <div className="form-grid">
        <div><label className="label">Hành động</label><select className="select" value={action} onChange={e=>setAction(e.target.value as "correct"|"void")}><option value="correct">Sửa số lít</option><option value="void">Hủy giao dịch</option></select></div>
        {action==="correct"&&<div><label className="label">Số lít đúng</label><Input value={liters} onChange={e=>setLiters(e.target.value)} inputMode="decimal" required/></div>}
        <div style={{gridColumn:"1/-1"}}><label className="label">Lý do *</label><textarea className="textarea" rows={3} value={reason} onChange={e=>setReason(e.target.value)} required/></div>
      </div>
      <div className="spacer"/><button className={`btn ${action==="void"?"btn-danger-solid":"btn-primary"}`} disabled={loading}>{action==="void"?"Xác nhận hủy":"Lưu điều chỉnh"}</button>
    </form>
    <ConfirmModal open={confirm} title={action==="void"?"Xác nhận hủy giao dịch?":"Xác nhận điều chỉnh?"} description={action==="void"?"Giao dịch sẽ được đánh dấu hủy, không xóa bản ghi gốc.":`Số lít hiệu lực sẽ được điều chỉnh thành ${liters} L.`} confirmLabel={action==="void"?"Hủy giao dịch":"Lưu điều chỉnh"} danger={action==="void"} loading={loading} onCancel={()=>setConfirm(false)} onConfirm={submit}/>
    <ActionModal open={result.open} tone={result.tone} title={result.title} description={result.description} onClose={()=>{const success=result.tone==="success";setResult(r=>({...r,open:false}));if(success)window.location.reload();}}/>
  </>;
}
