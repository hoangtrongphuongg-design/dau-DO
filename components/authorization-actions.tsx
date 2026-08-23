"use client";

import { useState } from "react";
import { ActionModal } from "@/components/ui/action-modal";
import { ConfirmModal } from "@/components/ui/confirm-modal";

export function AuthorizationActions({id}:{id:string}) {
  const [confirm,setConfirm]=useState(false);
  const [loading,setLoading]=useState(false);
  const [result,setResult]=useState<{open:boolean;tone:"success"|"error";title:string;description:string}>({open:false,tone:"success",title:"",description:""});

  async function revoke(){
    setLoading(true);
    try {
      const r=await fetch(`/api/admin/authorizations/${id}/revoke`,{method:'POST'});
      const d=await r.json().catch(()=>({}));
      setConfirm(false);
      if(!r.ok){setResult({open:true,tone:"error",title:"Không thể thu hồi quyền",description:d.error||"Vui lòng thử lại."});return;}
      setResult({open:true,tone:"success",title:"Đã thu hồi quyền",description:"Quyền hỗ trợ XSC đã hết hiệu lực kể từ thời điểm này."});
    } catch {
      setConfirm(false); setResult({open:true,tone:"error",title:"Không kết nối được máy chủ",description:"Vui lòng thử lại."});
    } finally {setLoading(false);}
  }

  return <>
    <button className="btn btn-danger" type="button" onClick={()=>setConfirm(true)} disabled={loading}>Thu hồi</button>
    <ConfirmModal open={confirm} title="Thu hồi quyền hỗ trợ?" description="CBCNV sẽ không thể ghi nhận dầu cho XSC sau khi quyền bị thu hồi." confirmLabel="Thu hồi quyền" danger loading={loading} onCancel={()=>setConfirm(false)} onConfirm={revoke}/>
    <ActionModal open={result.open} tone={result.tone} title={result.title} description={result.description} onClose={()=>{const success=result.tone==="success";setResult(r=>({...r,open:false}));if(success)window.location.reload();}}/>
  </>;
}
