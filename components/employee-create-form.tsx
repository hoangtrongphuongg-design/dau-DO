"use client";

import { useState } from "react";
import { UserPlus } from "lucide-react";
import { Input } from "@/components/ui/input";
import { ActionModal } from "@/components/ui/action-modal";

export function EmployeeCreateForm({units}:{units:{id:string;code:string}[]}) {
  const [loading,setLoading]=useState(false);
  const [modal,setModal]=useState<{open:boolean;tone:"success"|"error";title:string;description:string}>({open:false,tone:"success",title:"",description:""});

  async function submit(e:React.FormEvent<HTMLFormElement>){
    e.preventDefault();
    setLoading(true);
    const form=e.currentTarget;
    const f=new FormData(form);
    try {
      const r=await fetch('/api/admin/employees',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(Object.fromEntries(f))});
      const d=await r.json().catch(()=>({}));
      if(!r.ok){setModal({open:true,tone:"error",title:"Không thể thêm CBCNV",description:d.error||'Dữ liệu chưa được lưu.'});return;}
      form.reset();
      setModal({open:true,tone:"success",title:"Đã thêm CBCNV",description:"CBCNV đã được thêm vào danh mục và có thể sử dụng theo quyền hiện hành."});
    } catch {setModal({open:true,tone:"error",title:"Không kết nối được máy chủ",description:"Vui lòng thử lại."});}
    finally {setLoading(false);}
  }

  return <>
    <form className="card card-body" onSubmit={submit}>
      <h3 style={{marginTop:0,display:"flex",gap:9,alignItems:"center",color:"#16456f"}}><UserPlus size={20}/>Thêm CBCNV</h3>
      <div className="form-grid">
        <div><label className="label">Số danh bộ</label><Input name="employee_no" inputMode="numeric" maxLength={5} required/></div>
        <div><label className="label">Họ tên</label><Input name="full_name" required/></div>
        <div><label className="label">Đơn vị gốc</label><select name="unit_id" className="select" required><option value="">-- Chọn --</option>{units.map(u=><option key={u.id} value={u.id}>{u.code}</option>)}</select></div>
        <div><label className="label">Chức danh</label><Input name="job_title"/></div>
        <div><label className="label">PIN 4 số</label><Input name="pin" inputMode="numeric" maxLength={4} type="password" required/></div>
      </div>
      <div className="spacer"/><button className="btn btn-primary" disabled={loading}>{loading?'Đang lưu...':'Thêm CBCNV'}</button>
    </form>
    <ActionModal open={modal.open} tone={modal.tone} title={modal.title} description={modal.description} onClose={()=>{const success=modal.tone==="success";setModal(m=>({...m,open:false}));if(success)window.location.reload();}}/>
  </>;
}
