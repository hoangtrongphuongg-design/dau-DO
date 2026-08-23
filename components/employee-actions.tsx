"use client";

import { useState } from "react";
import { ActionModal } from "@/components/ui/action-modal";
import { ConfirmModal } from "@/components/ui/confirm-modal";

export function EmployeeActions({id,active}:{id:string;active:boolean}) {
  const [loading,setLoading]=useState(false);
  const [confirmToggle,setConfirmToggle]=useState(false);
  const [pinOpen,setPinOpen]=useState(false);
  const [pin,setPin]=useState("");
  const [result,setResult]=useState<{open:boolean;tone:"success"|"error";title:string;description:string}>({open:false,tone:"success",title:"",description:""});

  async function toggle(){
    setLoading(true);
    try {
      const r=await fetch(`/api/admin/employees/${id}`,{method:'PATCH',headers:{'content-type':'application/json'},body:JSON.stringify({active:!active})});
      const d=await r.json().catch(()=>({}));
      setConfirmToggle(false);
      if(!r.ok){setResult({open:true,tone:"error",title:"Không thể cập nhật CBCNV",description:d.error||"Vui lòng thử lại."});return;}
      setResult({open:true,tone:"success",title:active?"Đã khóa CBCNV":"Đã mở khóa CBCNV",description:active?"CBCNV sẽ không thể tạo giao dịch mới.":"CBCNV đã được kích hoạt lại."});
    } catch {setConfirmToggle(false);setResult({open:true,tone:"error",title:"Không kết nối được máy chủ",description:"Vui lòng thử lại."});}
    finally {setLoading(false);}
  }

  async function resetPin(){
    if(!/^\d{4}$/.test(pin)){setResult({open:true,tone:"error",title:"PIN chưa hợp lệ",description:"PIN mới phải gồm đúng 4 chữ số."});return;}
    setLoading(true);
    try {
      const r=await fetch(`/api/admin/employees/${id}`,{method:'PATCH',headers:{'content-type':'application/json'},body:JSON.stringify({pin})});
      const d=await r.json().catch(()=>({}));
      setPinOpen(false);
      if(!r.ok){setResult({open:true,tone:"error",title:"Không thể đổi PIN",description:d.error||"Vui lòng thử lại."});return;}
      setPin("");
      setResult({open:true,tone:"success",title:"Đã cập nhật PIN",description:"PIN 4 số mới đã được lưu an toàn."});
    } catch {setPinOpen(false);setResult({open:true,tone:"error",title:"Không kết nối được máy chủ",description:"Vui lòng thử lại."});}
    finally {setLoading(false);}
  }

  return <>
    <div className="actions">
      <button className="btn btn-secondary" type="button" onClick={()=>setPinOpen(true)} disabled={loading}>Đổi PIN</button>
      <button className={`btn ${active?'btn-danger':'btn-primary'}`} type="button" onClick={()=>setConfirmToggle(true)} disabled={loading}>{active?'Khóa':'Mở khóa'}</button>
    </div>

    <ConfirmModal open={confirmToggle} title={active?"Khóa CBCNV?":"Mở khóa CBCNV?"} description={active?"CBCNV sẽ không thể ghi nhận giao dịch mới cho đến khi được mở khóa.":"CBCNV sẽ được sử dụng lại theo quyền của đơn vị."} confirmLabel={active?"Khóa CBCNV":"Mở khóa"} danger={active} loading={loading} onCancel={()=>setConfirmToggle(false)} onConfirm={toggle}/>

    <ActionModal open={pinOpen} title="Đổi PIN 4 số" description="Nhập PIN mới cho CBCNV." tone="info" onClose={()=>{setPinOpen(false);setPin("");}} showCloseButton={false} actions={<><button className="btn btn-secondary" type="button" onClick={()=>{setPinOpen(false);setPin("");}}>Hủy</button><button className="btn btn-primary" type="button" onClick={resetPin} disabled={loading}>{loading?"Đang lưu...":"Lưu PIN mới"}</button></>}>
      <div><label className="label">PIN mới</label><input className="input" value={pin} onChange={e=>setPin(e.target.value.replace(/\D/g,"").slice(0,4))} inputMode="numeric" type="password" maxLength={4} autoFocus/></div>
    </ActionModal>

    <ActionModal open={result.open} tone={result.tone} title={result.title} description={result.description} onClose={()=>{const success=result.tone==="success";setResult(r=>({...r,open:false}));if(success)window.location.reload();}}/>
  </>;
}
