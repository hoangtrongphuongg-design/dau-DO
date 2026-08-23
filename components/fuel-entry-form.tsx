"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Droplet, Eye, EyeOff, LockKeyhole, ShieldCheck, UserRound, UserRoundCheck } from "lucide-react";
import { ActionModal } from "@/components/ui/action-modal";
import { WORK_AREAS } from "@/lib/constants";

type Employee = { employee_no:string; full_name:string; unit_code:string };

type ResultModal = {
  open:boolean;
  tone:"success"|"error";
  title:string;
  description?:string;
};

export function FuelEntryForm({ token, requiresWorkArea, consumerName }: { token:string; requiresWorkArea:boolean; consumerName:string }) {
  const [sdb,setSdb] = useState("");
  const [employee,setEmployee] = useState<Employee|null>(null);
  const [pin,setPin] = useState("");
  const [showPin,setShowPin] = useState(false);
  const [liters,setLiters] = useState("");
  const [workArea,setWorkArea] = useState("");
  const [note,setNote] = useState("");
  const [lookupMessage,setLookupMessage] = useState("");
  const [lookupError,setLookupError] = useState(false);
  const [lookupLoading,setLookupLoading] = useState(false);
  const [saving,setSaving] = useState(false);
  const [saved,setSaved] = useState<{ id:string; liters:number; employee_name:string }|null>(null);
  const [modal,setModal] = useState<ResultModal>({open:false,tone:"success",title:""});
  const requestId = useMemo(() => crypto.randomUUID(), [saved]);
  const pinRef = useRef<HTMLInputElement>(null);
  const litersRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (sdb.length !== 5) {
      setEmployee(null);
      setLookupMessage(sdb.length ? "Nhập đủ 5 số danh bộ để hệ thống tự nhận diện họ tên." : "");
      setLookupError(false);
      return;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setLookupLoading(true);
      setLookupMessage("Đang tra cứu CBCNV...");
      setLookupError(false);
      setEmployee(null);
      try {
        const res = await fetch("/api/fuel/lookup", {
          method:"POST",
          headers:{"content-type":"application/json"},
          body:JSON.stringify({ token, employee_no:sdb }),
          signal:controller.signal,
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          setLookupMessage(data.error || "Không tìm thấy CBCNV.");
          setLookupError(true);
          return;
        }
        setEmployee(data.employee);
        setLookupMessage("Đã nhận diện CBCNV. Nhập PIN để tiếp tục.");
        setLookupError(false);
        window.setTimeout(() => pinRef.current?.focus(), 80);
      } catch (error) {
        if ((error as Error).name !== "AbortError") {
          setLookupMessage("Không kết nối được máy chủ để tra cứu CBCNV.");
          setLookupError(true);
        }
      } finally {
        setLookupLoading(false);
      }
    }, 220);

    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [sdb, token]);

  useEffect(() => {
    if (pin.length === 4 && employee) window.setTimeout(() => litersRef.current?.focus(), 80);
  }, [pin, employee]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!employee) {
      setModal({open:true,tone:"error",title:"Chưa xác định người nhận",description:"Nhập đúng 5 số danh bộ và chờ hệ thống hiển thị họ tên trước khi xác nhận."});
      return;
    }
    if (!/^\d{4}$/.test(pin)) {
      setModal({open:true,tone:"error",title:"PIN chưa hợp lệ",description:"PIN phải gồm đúng 4 chữ số."});
      return;
    }
    if (requiresWorkArea && !workArea) {
      setModal({open:true,tone:"error",title:"Thiếu khu vực sử dụng",description:"Dầu vệ sinh - tẩy rửa bắt buộc chọn khu vực sử dụng."});
      return;
    }
    if (requiresWorkArea && workArea === "Khác" && !note.trim()) {
      setModal({open:true,tone:"error",title:"Thiếu nội dung công việc",description:"Khi chọn khu vực “Khác”, cần nhập nội dung công việc cụ thể."});
      return;
    }

    setSaving(true);
    try {
      const res = await fetch("/api/fuel/submit", {
        method:"POST",
        headers:{"content-type":"application/json"},
        body:JSON.stringify({ token, employee_no:sdb, pin, liters, work_area:workArea || null, note:note || null, request_id:requestId }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setModal({open:true,tone:"error",title:"Không thể ghi nhận lãnh dầu",description:data.error || "Giao dịch chưa được lưu. Vui lòng kiểm tra thông tin và thử lại."});
        return;
      }
      setSaved(data.transaction);
      setModal({open:true,tone:"success",title:"Đã ghi nhận thành công",description:"Giao dịch nhận dầu đã được lưu vào hệ thống."});
    } catch {
      setModal({open:true,tone:"error",title:"Mất kết nối",description:"Không kết nối được máy chủ. Giao dịch chưa được xác nhận."});
    } finally {
      setSaving(false);
    }
  }

  function reset() {
    setSdb(""); setEmployee(null); setPin(""); setLiters(""); setWorkArea(""); setNote(""); setLookupMessage(""); setLookupError(false); setSaved(null); setModal(m => ({...m,open:false}));
    window.setTimeout(() => document.getElementById("employee-no")?.focus(), 80);
  }

  return (
    <>
      <form onSubmit={submit} className="qr-form">
        <div className="qr-field">
          <label className="label" htmlFor="employee-no">Mã số danh bộ</label>
          <div className="qr-input-wrap">
            <UserRound className="qr-input-icon" size={22}/>
            <input
              id="employee-no"
              className="input"
              value={sdb}
              onChange={e => {
                const value = e.target.value.replace(/\D/g,"").slice(0,5);
                setSdb(value);
                setEmployee(null);
                setPin("");
              }}
              inputMode="numeric"
              autoComplete="off"
              enterKeyHint="next"
              placeholder="Ví dụ: 06136"
              maxLength={5}
              autoFocus
            />
          </div>
          {lookupMessage ? <div className={`lookup-state ${lookupError ? "error" : ""}`} aria-live="polite">
            {lookupLoading ? <span aria-hidden="true">●</span> : null}{lookupMessage}
          </div> : null}
        </div>

        {employee ? (
          <div className="employee-resolved" aria-live="polite">
            <div className="employee-resolved-icon"><UserRoundCheck size={23}/></div>
            <div>
              <div className="employee-resolved-name">{employee.full_name}</div>
              <div className="employee-resolved-unit">SDB {employee.employee_no} · Đơn vị gốc: {employee.unit_code}</div>
            </div>
          </div>
        ) : null}

        <div className="qr-field">
          <label className="label" htmlFor="fuel-pin">PIN 4 số</label>
          <div className="qr-input-wrap">
            <LockKeyhole className="qr-input-icon" size={22}/>
            <input
              ref={pinRef}
              id="fuel-pin"
              className="input"
              value={pin}
              onChange={e => setPin(e.target.value.replace(/\D/g,"").slice(0,4))}
              inputMode="numeric"
              autoComplete="off"
              enterKeyHint="next"
              type={showPin ? "text" : "password"}
              maxLength={4}
              placeholder="••••"
              disabled={!employee}
              style={{paddingRight:52}}
            />
            <button type="button" className="qr-password-toggle" onClick={() => setShowPin(v => !v)} disabled={!employee} aria-label={showPin ? "Ẩn PIN" : "Hiện PIN"}>
              {showPin ? <EyeOff size={22}/> : <Eye size={22}/>} 
            </button>
          </div>
        </div>

        <div className="qr-field">
          <label className="label" htmlFor="fuel-liters">Số lít dầu (L)</label>
          <div className="qr-input-wrap">
            <Droplet className="qr-input-icon" size={22}/>
            <input
              ref={litersRef}
              id="fuel-liters"
              className="input with-unit"
              value={liters}
              onChange={e => setLiters(e.target.value.replace(/[^0-9.,]/g,"").slice(0,8))}
              inputMode="decimal"
              enterKeyHint="done"
              placeholder="Nhập số lít"
              required
              disabled={!employee}
            />
            <span className="unit-label">L</span>
          </div>
        </div>

        {requiresWorkArea ? (
          <div className="qr-field">
            <label className="label" htmlFor="work-area">Khu vực sử dụng *</label>
            <select id="work-area" className="select" value={workArea} onChange={e=>setWorkArea(e.target.value)} disabled={!employee} style={{minHeight:54}}>
              <option value="">-- Chọn khu vực --</option>
              {WORK_AREAS.map(x => <option key={x} value={x}>{x}</option>)}
            </select>
          </div>
        ) : null}

        <div className="qr-field">
          <label className="label" htmlFor="fuel-note">Ghi chú{requiresWorkArea && workArea === "Khác" ? " *" : ""}</label>
          <textarea id="fuel-note" className="textarea" rows={2} value={note} onChange={e=>setNote(e.target.value)} placeholder={requiresWorkArea ? "Nội dung công việc (nếu cần)" : "Không bắt buộc"} disabled={!employee} />
        </div>

        <button className="btn btn-primary qr-submit" type="submit" disabled={!employee || saving || Boolean(saved)}>
          <ShieldCheck size={23}/>{saved ? "Đã ghi nhận" : saving ? "Đang ghi nhận..." : "Xác nhận lãnh dầu"}
        </button>
        {saved ? <button type="button" className="btn btn-secondary" style={{width:"100%",minHeight:52}} onClick={reset}>Giao dịch mới</button> : null}
      </form>

      <ActionModal
        open={modal.open}
        tone={modal.tone}
        title={modal.title}
        description={modal.description}
        onClose={() => {
          if (saved && modal.tone === "success") setModal(m => ({...m,open:false}));
          else setModal(m => ({...m,open:false}));
        }}
        closeLabel={saved && modal.tone === "success" ? "Đóng" : "Đóng"}
        actions={saved && modal.tone === "success" ? (
          <button type="button" className="btn btn-secondary" onClick={reset}>Giao dịch mới</button>
        ) : undefined}
      >
        {saved && modal.tone === "success" ? (
          <div className="modal-kv">
            <span>Đối tượng</span><strong>{consumerName}</strong>
            <span>Người nhận</span><strong>{saved.employee_name}</strong>
            <span>Số lượng</span><strong>{new Intl.NumberFormat("vi-VN").format(saved.liters)} L</strong>
          </div>
        ) : null}
      </ActionModal>
    </>
  );
}
