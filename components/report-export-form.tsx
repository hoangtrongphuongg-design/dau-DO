"use client";

import { useState } from "react";
import { Download } from "lucide-react";
import { ActionModal } from "@/components/ui/action-modal";

type Consumer = {id:string;name:string};

export function ReportExportForm({consumers}:{consumers:Consumer[]}){
  const [loading,setLoading]=useState(false);
  const [modal,setModal]=useState<{open:boolean;tone:"success"|"error";title:string;description:string}>({open:false,tone:"success",title:"",description:""});

  async function submit(e:React.FormEvent<HTMLFormElement>){
    e.preventDefault();
    setLoading(true);
    const params=new URLSearchParams();
    const fd=new FormData(e.currentTarget);
    for(const [k,v] of fd.entries()) if(String(v).trim()) params.set(k,String(v).trim());
    try{
      const res=await fetch(`/api/admin/reports/export?${params.toString()}`);
      if(!res.ok){const data=await res.json().catch(()=>({}));setModal({open:true,tone:"error",title:"Không thể xuất Excel",description:data.error||"Vui lòng thử lại."});return;}
      const blob=await res.blob();
      const cd=res.headers.get("content-disposition")||"";
      const filename=cd.match(/filename="?([^";]+)"?/i)?.[1]||"DAU-XSC.xlsx";
      const url=URL.createObjectURL(blob);
      const a=document.createElement("a");a.href=url;a.download=filename;document.body.appendChild(a);a.click();a.remove();URL.revokeObjectURL(url);
      setModal({open:true,tone:"success",title:"Đã tạo file Excel",description:"File báo cáo đã được tải xuống thiết bị."});
    }catch{setModal({open:true,tone:"error",title:"Không thể xuất Excel",description:"Không kết nối được máy chủ."});}
    finally{setLoading(false);}
  }

  return <>
    <form className="card card-body" onSubmit={submit}>
      <div className="form-grid">
        <div><label className="label">Từ ngày</label><input className="input" type="date" name="from"/></div>
        <div><label className="label">Đến ngày</label><input className="input" type="date" name="to"/></div>
        <div><label className="label">Đối tượng</label><select className="select" name="consumer"><option value="">Tất cả</option>{consumers.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></div>
        <div><label className="label">Đơn vị gốc CBCNV</label><input className="input" name="unit" placeholder="Ví dụ: XSC"/></div>
      </div>
      <div className="form-actions-row"><button className="btn btn-primary" type="submit" disabled={loading}><Download size={18}/>{loading?"Đang tạo file...":"Xuất Excel"}</button></div>
    </form>
    <ActionModal open={modal.open} tone={modal.tone} title={modal.title} description={modal.description} onClose={()=>setModal(m=>({...m,open:false}))}/>
  </>;
}
