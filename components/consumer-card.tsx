"use client";

import { useState } from "react";
import { Copy, ExternalLink, Pencil, Printer, Power } from "lucide-react";
import { ActionModal } from "@/components/ui/action-modal";
import { ConfirmModal } from "@/components/ui/confirm-modal";
import { Input } from "@/components/ui/input";

export function ConsumerCard({id,name,code,location,ownerUnit,url,active}:{id:string;name:string;code:string;location:string;ownerUnit:string;url:string;active:boolean}) {
  const [editOpen,setEditOpen]=useState(false);
  const [statusConfirm,setStatusConfirm]=useState(false);
  const [loading,setLoading]=useState(false);
  const [result,setResult]=useState<{open:boolean;tone:"success"|"error"|"info";title:string;description:string}>({open:false,tone:"success",title:"",description:""});

  async function copy(){
    try {
      await navigator.clipboard.writeText(url);
      setResult({open:true,tone:"success",title:"Đã sao chép đường dẫn",description:"Đường dẫn QR cố định của thiết bị đã được sao chép."});
    } catch {
      setResult({open:true,tone:"error",title:"Không thể sao chép",description:"Trình duyệt không cho phép truy cập bộ nhớ tạm."});
    }
  }

  function printQr(){
    const printWindow=window.open("","_blank","width=760,height=860");
    if(!printWindow){setResult({open:true,tone:"error",title:"Không thể mở cửa sổ in",description:"Trình duyệt đang chặn cửa sổ bật lên. Hãy cho phép pop-up rồi thử lại."});return;}
    const doc=printWindow.document;
    doc.title=`QR - ${name}`;
    const style=doc.createElement("style");
    style.textContent="body{font-family:Arial,sans-serif;text-align:center;padding:36px;color:#123b66}h1{font-size:24px;margin-bottom:8px}p{color:#607086;margin-top:0}img{width:520px;max-width:90vw;height:auto;margin-top:18px}small{display:block;margin-top:20px;color:#6b7788;word-break:break-all}@media print{button{display:none}}";
    doc.head.appendChild(style);
    const title=doc.createElement("h1"); title.textContent=name;
    const meta=doc.createElement("p"); meta.textContent=`${code} · ${ownerUnit} · ${location}`;
    const img=doc.createElement("img"); img.alt=`QR ${name}`; img.src=`/api/admin/consumers/${id}/qr`;
    const note=doc.createElement("small"); note.textContent="QR cố định theo thiết bị – không thay đổi trong quá trình sử dụng.";
    doc.body.append(title,meta,img,note);
    img.onload=()=>{printWindow.focus();printWindow.print();};
  }

  async function update(payload:Record<string,unknown>,successTitle:string){
    setLoading(true);
    try{
      const response=await fetch(`/api/admin/consumers/${id}`,{method:"PATCH",headers:{"content-type":"application/json"},body:JSON.stringify(payload)});
      const data=await response.json().catch(()=>({}));
      if(!response.ok){setResult({open:true,tone:"error",title:"Không thể cập nhật thiết bị",description:data.error||"Vui lòng thử lại."});return false;}
      setResult({open:true,tone:"success",title:successTitle,description:"Thông tin thiết bị đã được cập nhật. QR cố định vẫn giữ nguyên."});
      return true;
    }catch{
      setResult({open:true,tone:"error",title:"Không kết nối được máy chủ",description:"Vui lòng thử lại."});
      return false;
    }finally{setLoading(false);}
  }

  async function submitEdit(event:React.FormEvent<HTMLFormElement>){
    event.preventDefault();
    const form=new FormData(event.currentTarget);
    const ok=await update({name:String(form.get("name")||""),location:String(form.get("location")||"")},"Đã cập nhật thiết bị");
    if(ok)setEditOpen(false);
  }

  async function toggleStatus(){
    const ok=await update({active:!active},active?"Đã tạm ngưng thiết bị":"Đã kích hoạt thiết bị");
    if(ok)setStatusConfirm(false);
  }

  return <>
    <article className="card">
      <div className="card-header" style={{display:"flex",gap:10,alignItems:"center",justifyContent:"space-between"}}>
        <div>
          <strong style={{color:"#15436d"}}>{name}</strong>
          <div style={{fontSize:12,color:"#708096",marginTop:4}}>{code} · {ownerUnit} · {location}</div>
        </div>
        <span className={active?"status status-ok":"status status-muted"}>{active?"Đang dùng":"Tạm ngưng"}</span>
      </div>
      <div className="card-body" style={{textAlign:"center"}}>
        <img src={`/api/admin/consumers/${id}/qr`} alt={`QR ${name}`} width={220} height={220} style={{maxWidth:"100%",height:"auto",borderRadius:14,border:"1px solid #e2e9f0",padding:8,background:"white"}}/>
        <div style={{fontSize:11,color:"#7a8797",wordBreak:"break-all",margin:"10px 0"}}>{url}</div>
        <div style={{fontSize:12,fontWeight:800,color:"#50708f",marginBottom:12}}>QR cố định theo thiết bị</div>
        <div className="actions" style={{justifyContent:"center"}}>
          <a className="btn btn-primary" href={url} target="_blank" rel="noreferrer"><ExternalLink size={16}/>Mở form</a>
          <button className="btn btn-secondary" type="button" onClick={copy}><Copy size={16}/>Sao chép link</button>
          <button className="btn btn-secondary" type="button" onClick={printQr}><Printer size={16}/>In QR</button>
          <button className="btn btn-secondary" type="button" onClick={()=>setEditOpen(true)}><Pencil size={16}/>Chỉnh sửa</button>
          <button className={active?"btn btn-danger":"btn btn-secondary"} type="button" onClick={()=>setStatusConfirm(true)}><Power size={16}/>{active?"Tạm ngưng":"Kích hoạt"}</button>
        </div>
      </div>
    </article>

    <ActionModal
      open={editOpen}
      tone="info"
      title="Chỉnh sửa thiết bị"
      description="Chỉ thay đổi thông tin hiển thị. QR của thiết bị không đổi."
      onClose={()=>!loading&&setEditOpen(false)}
      showCloseButton={false}
      actions={<>
        <button type="button" className="btn btn-secondary" onClick={()=>setEditOpen(false)} disabled={loading}>Hủy</button>
        <button type="submit" form={`edit-consumer-${id}`} className="btn btn-primary" disabled={loading}>{loading?"Đang lưu...":"Lưu thay đổi"}</button>
      </>}
    >
      <form id={`edit-consumer-${id}`} onSubmit={submitEdit} style={{display:"grid",gap:12}}>
        <div><label className="label">Tên thiết bị</label><Input name="name" defaultValue={name} required/></div>
        <div><label className="label">Vị trí</label><Input name="location" defaultValue={location} required/></div>
      </form>
    </ActionModal>

    <ConfirmModal
      open={statusConfirm}
      title={active?"Tạm ngưng thiết bị?":"Kích hoạt thiết bị?"}
      description={active?"Thiết bị sẽ không nhận giao dịch dầu mới cho đến khi được kích hoạt lại. QR vẫn được giữ nguyên.":"Thiết bị sẽ được phép ghi nhận giao dịch dầu trở lại với QR hiện tại."}
      confirmLabel={active?"Tạm ngưng":"Kích hoạt"}
      danger={active}
      loading={loading}
      onCancel={()=>setStatusConfirm(false)}
      onConfirm={toggleStatus}
    />

    <ActionModal open={result.open} tone={result.tone} title={result.title} description={result.description} onClose={()=>{const reload=result.tone==="success"&&result.title!=="Đã sao chép đường dẫn";setResult(r=>({...r,open:false}));if(reload)window.location.reload();}}/>
  </>;
}
