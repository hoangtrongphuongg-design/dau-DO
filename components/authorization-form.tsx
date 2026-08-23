"use client";

import { useState } from "react";
import { KeyRound } from "lucide-react";
import { Input } from "@/components/ui/input";
import { ActionModal } from "@/components/ui/action-modal";

export function AuthorizationForm({employees}:{employees:{id:string;label:string}[]}) {
  const [loading,setLoading]=useState(false);
  const [modal,setModal]=useState<{open:boolean;tone:"success"|"error";title:string;description:string}>({open:false,tone:"success",title:"",description:""});

  async function submit(e:React.FormEvent<HTMLFormElement>){
    e.preventDefault();
    setLoading(true);
    const form=e.currentTarget;
    const f=new FormData(form);
    const raw=Object.fromEntries(f);
    try {
      const r=await fetch('/api/admin/authorizations',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(raw)});
      const d=await r.json().catch(()=>({}));
      if(!r.ok){
        setModal({open:true,tone:"error",title:"Không thể cấp quyền",description:d.error||'Dữ liệu chưa được lưu.'});
        return;
      }
      setModal({open:true,tone:"success",title:"Đã cấp quyền XSC",description:"Khoảng thời gian hỗ trợ đã được lưu vào hệ thống."});
      form.reset();
    } catch {
      setModal({open:true,tone:"error",title:"Không kết nối được máy chủ",description:"Vui lòng thử lại."});
    } finally { setLoading(false); }
  }

  return <>
    <form className="card card-body" onSubmit={submit}>
      <h3 style={{marginTop:0,display:"flex",gap:9,alignItems:"center",color:"#16456f"}}><KeyRound size={20}/>Cấp quyền tạm thời cho XSC</h3>
      <div className="form-grid">
        <div style={{gridColumn:'1/-1'}}><label className="label">CBCNV</label><select name="employee_id" className="select" required><option value="">-- Chọn CBCNV --</option>{employees.map(e=><option key={e.id} value={e.id}>{e.label}</option>)}</select></div>
        <div><label className="label">Từ thời điểm</label><Input name="valid_from" type="datetime-local" required/></div>
        <div><label className="label">Đến thời điểm</label><Input name="valid_to" type="datetime-local" required/></div>
        <div style={{gridColumn:'1/-1'}}><label className="label">Ghi chú</label><Input name="note" placeholder="Ví dụ: hỗ trợ lái xe Grove trong đợt sửa chữa"/></div>
      </div>
      <div className="spacer"/><button className="btn btn-primary" disabled={loading}>{loading?'Đang lưu...':'Cấp quyền'}</button>
    </form>
    <ActionModal open={modal.open} tone={modal.tone} title={modal.title} description={modal.description} onClose={()=>{const success=modal.tone==="success";setModal(m=>({...m,open:false}));if(success)window.location.reload();}} />
  </>;
}
