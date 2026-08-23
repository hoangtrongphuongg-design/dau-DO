"use client";

import { useState } from "react";
import { Plus, Truck } from "lucide-react";
import { Input } from "@/components/ui/input";
import { ActionModal } from "@/components/ui/action-modal";

export function ConsumerCreateButton() {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<{open:boolean;tone:"success"|"error";title:string;description:string}>({open:false,tone:"success",title:"",description:""});

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    const form = event.currentTarget;
    const data = Object.fromEntries(new FormData(form));
    try {
      const response = await fetch("/api/admin/consumers", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(data),
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) {
        setOpen(false);
        setResult({open:true,tone:"error",title:"Không thể thêm thiết bị",description:payload.error || "Dữ liệu chưa được lưu."});
        return;
      }
      form.reset();
      setOpen(false);
      setResult({open:true,tone:"success",title:"Đã thêm thiết bị",description:`${payload.consumer?.name || "Thiết bị"} đã được tạo với một QR cố định dùng xuyên suốt theo thiết bị.`});
    } catch {
      setOpen(false);
      setResult({open:true,tone:"error",title:"Không kết nối được máy chủ",description:"Vui lòng thử lại."});
    } finally {
      setLoading(false);
    }
  }

  return <>
    <button type="button" className="btn btn-primary" onClick={() => setOpen(true)}><Plus size={17}/>Thêm thiết bị</button>

    <ActionModal
      open={open}
      tone="info"
      title="Thêm thiết bị mới"
      description="Thiết bị mới thuộc XSC. Hệ thống sẽ tạo một QR cố định duy nhất khi lưu."
      onClose={() => !loading && setOpen(false)}
      showCloseButton={false}
      actions={<>
        <button type="button" className="btn btn-secondary" onClick={() => setOpen(false)} disabled={loading}>Hủy</button>
        <button type="submit" form="consumer-create-form" className="btn btn-primary" disabled={loading}><Truck size={17}/>{loading ? "Đang tạo..." : "Tạo thiết bị"}</button>
      </>}
    >
      <form id="consumer-create-form" onSubmit={submit}>
        <div style={{display:"grid",gap:12}}>
          <div><label className="label">Tên thiết bị *</label><Input name="name" placeholder="VD: Xe cẩu Hino 93A-54383" required autoFocus /></div>
          <div><label className="label">Mã thiết bị</label><Input name="code" placeholder="Để trống để hệ thống tự tạo" maxLength={50}/><div className="field-hint">Mã kỹ thuật nội bộ, không phải QR token.</div></div>
          <div><label className="label">Vị trí *</label>
            <select name="location" className="select" defaultValue="Nhà máy" required>
              <option value="Nhà máy">Nhà máy</option>
              <option value="Mỏ Tà Thiết">Mỏ Tà Thiết</option>
              <option value="Khác">Khác</option>
            </select>
          </div>
        </div>
      </form>
    </ActionModal>

    <ActionModal
      open={result.open}
      tone={result.tone}
      title={result.title}
      description={result.description}
      onClose={() => {
        const success = result.tone === "success";
        setResult((current) => ({...current,open:false}));
        if (success) window.location.reload();
      }}
    />
  </>;
}
