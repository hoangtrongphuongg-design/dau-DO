"use client";

import { useState } from "react";
import { Copy, ExternalLink, QrCode, RefreshCw } from "lucide-react";
import { ActionModal } from "@/components/ui/action-modal";
import { ConfirmModal } from "@/components/ui/confirm-modal";

export function ConsumerCard({id,name,code,location,ownerUnit,url}:{id:string;name:string;code:string;location:string;ownerUnit:string;url:string}) {
  const [loading,setLoading]=useState(false);
  const [confirm,setConfirm]=useState(false);
  const [result,setResult]=useState<{open:boolean;tone:"success"|"error";title:string;description:string}>({open:false,tone:"success",title:"",description:""});

  async function rotate(){
    setLoading(true);
    try {
      const r=await fetch(`/api/admin/consumers/${id}/rotate`,{method:'POST'});
      const d=await r.json().catch(()=>({}));
      setConfirm(false);
      if(!r.ok){setResult({open:true,tone:"error",title:"Không thể tạo QR mới",description:d.error||"Vui lòng thử lại."});return;}
      setResult({open:true,tone:"success",title:"Tạo lại QR thành công",description:`QR mới đã được tạo cho ${name}. QR cũ ngừng hoạt động ngay.`});
    } catch {setConfirm(false);setResult({open:true,tone:"error",title:"Không kết nối được máy chủ",description:"Vui lòng thử lại."});}
    finally {setLoading(false);}
  }

  async function copy(){
    try {
      await navigator.clipboard.writeText(url);
      setResult({open:true,tone:"success",title:"Đã sao chép đường dẫn",description:"Đường dẫn QR đã được sao chép vào bộ nhớ tạm."});
    } catch {setResult({open:true,tone:"error",title:"Không thể sao chép",description:"Trình duyệt không cho phép truy cập bộ nhớ tạm."});}
  }

  return <>
    <article className="card">
      <div className="card-header" style={{display:"flex",gap:10,alignItems:"center"}}>
        <div className="quick-icon"><QrCode size={21}/></div>
        <div><strong style={{color:"#15436d"}}>{name}</strong><div style={{fontSize:12,color:'#708096',marginTop:4}}>{code} · {ownerUnit} · {location}</div></div>
      </div>
      <div className="card-body" style={{textAlign:'center'}}>
        <img src={`/api/admin/consumers/${id}/qr`} alt={`QR ${name}`} width={220} height={220} style={{maxWidth:'100%',height:'auto',borderRadius:14,border:"1px solid #e2e9f0",padding:8,background:"white"}}/>
        <div style={{fontSize:11,color:'#7a8797',wordBreak:'break-all',margin:'10px 0'}}>{url}</div>
        <div className="actions" style={{justifyContent:'center'}}>
          <a className="btn btn-primary" href={url} target="_blank" rel="noreferrer"><ExternalLink size={16}/>Mở form</a>
          <button className="btn btn-secondary" type="button" onClick={copy}><Copy size={16}/>Sao chép link</button>
          <button className="btn btn-danger" type="button" onClick={()=>setConfirm(true)} disabled={loading}><RefreshCw size={16}/>{loading?'Đang tạo...':'Tạo QR mới'}</button>
        </div>
      </div>
    </article>
    <ConfirmModal open={confirm} title="Tạo QR mới?" description="QR hiện tại sẽ ngừng hoạt động ngay. Dữ liệu lịch sử không bị ảnh hưởng." confirmLabel="Tạo QR mới" danger loading={loading} onCancel={()=>setConfirm(false)} onConfirm={rotate}/>
    <ActionModal open={result.open} tone={result.tone} title={result.title} description={result.description} onClose={()=>{const reload=result.tone==="success"&&result.title.includes("QR");setResult(r=>({...r,open:false}));if(reload)window.location.reload();}}/>
  </>;
}
