"use client";
import { useMemo, useRef, useState } from "react";
import { PlusCircle, X } from "lucide-react";
import { ActionModal } from "@/components/ui/action-modal";
import { ConfirmModal } from "@/components/ui/confirm-modal";

type Consumer={id:string;name:string;requires_work_area:boolean};
type Employee={employee_no:string;full_name:string;unit_code:string};
function localNow(){const d=new Date();return new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,16);}

export function ManualTransactionDialog({consumers,employees}:{consumers:Consumer[];employees:Employee[]}){
  const [open,setOpen]=useState(false);const [confirm,setConfirm]=useState(false);const [loading,setLoading]=useState(false);
  const [consumerId,setConsumerId]=useState(consumers[0]?.id||"");const [employeeNo,setEmployeeNo]=useState("");const [liters,setLiters]=useState("");const [occurredAt,setOccurredAt]=useState(localNow());const [workArea,setWorkArea]=useState("");const [note,setNote]=useState("");const [reason,setReason]=useState("");
  const [result,setResult]=useState<{open:boolean;tone:"success"|"error";title:string;description:string}>({open:false,tone:"success",title:"",description:""});
  const requestId=useRef(crypto.randomUUID());
  const employee=useMemo(()=>employees.find(e=>e.employee_no===employeeNo.trim()),[employees,employeeNo]);
  const consumer=useMemo(()=>consumers.find(c=>c.id===consumerId),[consumers,consumerId]);
  function validate(e:React.FormEvent){e.preventDefault();if(!employee){setResult({open:true,tone:"error",title:"Không tìm thấy CBCNV",description:"Nhập đúng số danh bộ có trong hệ thống."});return;}if(!(Number(liters.replace(",","."))>0)){setResult({open:true,tone:"error",title:"Số lít chưa hợp lệ",description:"Số lít phải lớn hơn 0."});return;}if(consumer?.requires_work_area&&!workArea.trim()){setResult({open:true,tone:"error",title:"Thiếu khu vực",description:"Đối tượng này bắt buộc nhập khu vực sử dụng."});return;}if(reason.trim().length<3){setResult({open:true,tone:"error",title:"Thiếu lý do",description:"Bắt buộc ghi lý do bổ sung giao dịch."});return;}setConfirm(true);}
  async function submit(){setLoading(true);try{const r=await fetch("/api/admin/transactions",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({request_id:requestId.current,consumer_id:consumerId,employee_no:employeeNo.trim(),liters,occurred_at:occurredAt,work_area:workArea,note,reason})});const d=await r.json().catch(()=>({}));setConfirm(false);if(!r.ok){setResult({open:true,tone:"error",title:"Không thể bổ sung giao dịch",description:d.error||"Vui lòng thử lại."});return;}setOpen(false);setResult({open:true,tone:"success",title:"Đã bổ sung giao dịch",description:"Giao dịch đã được ghi nhận với nguồn nhập Admin bổ sung và lưu audit."});}catch{setConfirm(false);setResult({open:true,tone:"error",title:"Không kết nối được máy chủ",description:"Vui lòng thử lại."});}finally{setLoading(false);}}
  return <>
    <button className="btn btn-primary" type="button" onClick={()=>setOpen(true)}><PlusCircle size={18}/>Bổ sung giao dịch</button>
    {open&&<div className="modal-backdrop" onMouseDown={e=>{if(e.currentTarget===e.target)setOpen(false)}}><form className="action-modal manual-entry-modal" onSubmit={validate} style={{textAlign:"left"}}><button className="modal-close" type="button" onClick={()=>setOpen(false)}><X size={18}/></button><h2 className="modal-title" style={{textAlign:"left"}}>Bổ sung giao dịch</h2><p className="modal-description" style={{textAlign:"left",marginLeft:0}}>Dùng khi CBCNV quên quét QR hoặc quên nhập tại thời điểm nhận dầu.</p><div className="modal-content">
      <div className="form-grid">
        <div><label className="label">Thiết bị / mục đích *</label><select className="select" value={consumerId} onChange={e=>setConsumerId(e.target.value)} required>{consumers.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></div>
        <div><label className="label">Thời điểm thực tế *</label><input className="input" type="datetime-local" value={occurredAt} onChange={e=>setOccurredAt(e.target.value)} required/></div>
        <div><label className="label">Số danh bộ *</label><input className="input" inputMode="numeric" list="manual-employee-list" value={employeeNo} onChange={e=>setEmployeeNo(e.target.value)} placeholder="Nhập SDB" required/><datalist id="manual-employee-list">{employees.map(e=><option key={e.employee_no} value={e.employee_no}>{e.full_name} - {e.unit_code}</option>)}</datalist>{employee&&<div className="field-hint"><strong>{employee.full_name}</strong> · {employee.unit_code}</div>}</div>
        <div><label className="label">Số lít *</label><input className="input" inputMode="decimal" value={liters} onChange={e=>setLiters(e.target.value)} placeholder="Ví dụ: 65" required/></div>
        {consumer?.requires_work_area&&<div><label className="label">Khu vực sử dụng *</label><input className="input" value={workArea} onChange={e=>setWorkArea(e.target.value)} placeholder="Cối / NBS / Lò / ..." required/></div>}
        <div><label className="label">Ghi chú</label><input className="input" value={note} onChange={e=>setNote(e.target.value)} maxLength={500}/></div>
        <div style={{gridColumn:"1/-1"}}><label className="label">Lý do bổ sung *</label><textarea className="textarea" rows={3} value={reason} onChange={e=>setReason(e.target.value)} placeholder="Ví dụ: Quên quét QR khi nhận dầu" required/></div>
      </div>
    </div><div className="modal-actions"><button className="btn btn-secondary" type="button" onClick={()=>setOpen(false)}>Đóng</button><button className="btn btn-primary" type="submit">Xác nhận bổ sung</button></div></form></div>}
    <ConfirmModal open={confirm} title="Xác nhận bổ sung giao dịch?" description={`${employee?.full_name||employeeNo} · ${consumer?.name||""} · ${liters||0} L`} confirmLabel="Ghi nhận" loading={loading} onCancel={()=>setConfirm(false)} onConfirm={submit}/>
    <ActionModal open={result.open} tone={result.tone} title={result.title} description={result.description} onClose={()=>{const ok=result.tone==="success";setResult(r=>({...r,open:false}));if(ok)window.location.reload();}}/>
  </>;
}
