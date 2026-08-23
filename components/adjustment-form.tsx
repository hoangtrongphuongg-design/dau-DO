"use client";

import { useMemo, useState } from "react";
import { Edit3, Trash2 } from "lucide-react";
import { ActionModal } from "@/components/ui/action-modal";
import { ConfirmModal } from "@/components/ui/confirm-modal";

type Consumer={id:string;name:string;requires_work_area:boolean};
type Employee={employee_no:string;full_name:string;unit_code:string};
type Initial={consumer_id:string;employee_no:string;liters:number;occurred_at:string;work_area:string;note:string;status:string};

export function AdjustmentForm({transactionId,initial,consumers,employees}:{transactionId:string;initial:Initial;consumers:Consumer[];employees:Employee[]}){
  const [consumerId,setConsumerId]=useState(initial.consumer_id);const [employeeNo,setEmployeeNo]=useState(initial.employee_no);const [liters,setLiters]=useState(String(initial.liters));const [occurredAt,setOccurredAt]=useState(initial.occurred_at);const [workArea,setWorkArea]=useState(initial.work_area);const [note,setNote]=useState(initial.note);const [reason,setReason]=useState("");
  const [pending,setPending]=useState<"update"|"void"|null>(null);const [loading,setLoading]=useState(false);const [result,setResult]=useState<{open:boolean;tone:"success"|"error";title:string;description:string}>({open:false,tone:"success",title:"",description:""});
  const employee=useMemo(()=>employees.find(e=>e.employee_no===employeeNo.trim()),[employees,employeeNo]);const consumer=useMemo(()=>consumers.find(c=>c.id===consumerId),[consumers,consumerId]);
  function askUpdate(e:React.FormEvent){e.preventDefault();if(initial.status==="void"){setResult({open:true,tone:"error",title:"Giao dịch đã hủy",description:"Không thể chỉnh sửa giao dịch đã hủy."});return;}if(!employee){setResult({open:true,tone:"error",title:"Không tìm thấy CBCNV",description:"Nhập đúng số danh bộ có trong hệ thống."});return;}if(!(Number(liters.replace(",","."))>0)){setResult({open:true,tone:"error",title:"Số lít chưa hợp lệ",description:"Số lít phải lớn hơn 0."});return;}if(consumer?.requires_work_area&&!workArea.trim()){setResult({open:true,tone:"error",title:"Thiếu khu vực",description:"Đối tượng này bắt buộc nhập khu vực sử dụng."});return;}if(reason.trim().length<3){setResult({open:true,tone:"error",title:"Thiếu lý do chỉnh sửa",description:"Bắt buộc nhập lý do để lưu audit."});return;}setPending("update");}
  async function submit(){if(!pending)return;setLoading(true);try{const r=pending==="update"?await fetch(`/api/admin/transactions/${transactionId}`,{method:"PATCH",headers:{"content-type":"application/json"},body:JSON.stringify({consumer_id:consumerId,employee_no:employeeNo.trim(),liters,occurred_at:occurredAt,work_area:workArea,note,reason})}):await fetch(`/api/admin/transactions/${transactionId}/adjust`,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({action:"void",corrected_liters:null,reason})});const d=await r.json().catch(()=>({}));const type=pending;setPending(null);if(!r.ok){setResult({open:true,tone:"error",title:type==="update"?"Không thể cập nhật":"Không thể hủy giao dịch",description:d.error||"Vui lòng thử lại."});return;}setResult({open:true,tone:"success",title:type==="update"?"Đã cập nhật giao dịch":"Đã hủy giao dịch",description:type==="update"?"Giá trị mới đã được áp dụng; dữ liệu trước/sau và lý do đã lưu trong audit.":"Giao dịch được đánh dấu hủy và vẫn giữ lịch sử."});}catch{setPending(null);setResult({open:true,tone:"error",title:"Không kết nối được máy chủ",description:"Vui lòng thử lại."});}finally{setLoading(false);}}
  return <>
    <form className="card card-body" onSubmit={askUpdate}>
      <h3 style={{marginTop:0,display:"flex",gap:9,alignItems:"center",color:"#16456f"}}><Edit3 size={20}/>Chỉnh sửa giao dịch</h3>
      <p style={{color:"#718095",fontSize:13,marginTop:-6}}>Admin được cập nhật dữ liệu; bắt buộc ghi lý do. Hệ thống lưu audit trước và sau thay đổi.</p>
      <div className="form-grid">
        <div><label className="label">Thiết bị / mục đích</label><select className="select" value={consumerId} onChange={e=>setConsumerId(e.target.value)}>{consumers.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></div>
        <div><label className="label">Thời điểm thực tế</label><input className="input" type="datetime-local" value={occurredAt} onChange={e=>setOccurredAt(e.target.value)}/></div>
        <div><label className="label">Số danh bộ</label><input className="input" inputMode="numeric" list="edit-employee-list" value={employeeNo} onChange={e=>setEmployeeNo(e.target.value)}/><datalist id="edit-employee-list">{employees.map(e=><option key={e.employee_no} value={e.employee_no}>{e.full_name} - {e.unit_code}</option>)}</datalist>{employee&&<div className="field-hint"><strong>{employee.full_name}</strong> · {employee.unit_code}</div>}</div>
        <div><label className="label">Số lít hiệu lực</label><input className="input" inputMode="decimal" value={liters} onChange={e=>setLiters(e.target.value)}/></div>
        {consumer?.requires_work_area&&<div><label className="label">Khu vực sử dụng</label><input className="input" value={workArea} onChange={e=>setWorkArea(e.target.value)}/></div>}
        <div><label className="label">Ghi chú</label><input className="input" value={note} onChange={e=>setNote(e.target.value)} maxLength={500}/></div>
        <div style={{gridColumn:"1/-1"}}><label className="label">Lý do chỉnh sửa / hủy *</label><textarea className="textarea" rows={3} value={reason} onChange={e=>setReason(e.target.value)} placeholder="Bắt buộc để phục vụ audit"/></div>
      </div>
      <div className="spacer"/><div className="actions"><button className="btn btn-primary" type="submit" disabled={initial.status==="void"}>Lưu cập nhật</button><button className="btn btn-danger" type="button" disabled={initial.status==="void"} onClick={()=>{if(reason.trim().length<3){setResult({open:true,tone:"error",title:"Thiếu lý do",description:"Nhập lý do hủy giao dịch trước khi tiếp tục."});return;}setPending("void")}}><Trash2 size={17}/>Hủy giao dịch</button></div>
    </form>
    <ConfirmModal open={pending!==null} title={pending==="update"?"Xác nhận cập nhật giao dịch?":"Xác nhận hủy giao dịch?"} description={pending==="update"?"Dữ liệu mới sẽ được dùng cho báo cáo; audit vẫn giữ giá trị trước khi sửa.":"Giao dịch sẽ không được tính vào số liệu hiệu lực nhưng vẫn giữ lịch sử."} confirmLabel={pending==="update"?"Lưu cập nhật":"Hủy giao dịch"} danger={pending==="void"} loading={loading} onCancel={()=>setPending(null)} onConfirm={submit}/>
    <ActionModal open={result.open} tone={result.tone} title={result.title} description={result.description} onClose={()=>{const ok=result.tone==="success";setResult(r=>({...r,open:false}));if(ok)window.location.reload();}}/>
  </>;
}
