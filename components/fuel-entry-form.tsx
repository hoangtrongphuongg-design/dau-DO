"use client";

import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { WORK_AREAS } from "@/lib/constants";

type Employee = { employee_no:string; full_name:string; unit_code:string };

export function FuelEntryForm({ token, requiresWorkArea, consumerName }: { token:string; requiresWorkArea:boolean; consumerName:string }) {
  const [sdb,setSdb] = useState("");
  const [employee,setEmployee] = useState<Employee|null>(null);
  const [pin,setPin] = useState("");
  const [liters,setLiters] = useState("");
  const [workArea,setWorkArea] = useState("");
  const [note,setNote] = useState("");
  const [error,setError] = useState("");
  const [loading,setLoading] = useState(false);
  const [saved,setSaved] = useState<{ id:string; liters:number; employee_name:string }|null>(null);
  const requestId = useMemo(() => crypto.randomUUID(), [saved]);

  async function lookup() {
    setError(""); setEmployee(null);
    if (!/^\d{5}$/.test(sdb)) { setError("Số danh bộ phải gồm 5 chữ số."); return; }
    setLoading(true);
    const res = await fetch("/api/fuel/lookup", { method:"POST", headers:{"content-type":"application/json"}, body:JSON.stringify({ token, employee_no:sdb }) });
    const data = await res.json().catch(()=>({})); setLoading(false);
    if (!res.ok) { setError(data.error || "Không tìm thấy CBCNV"); return; }
    setEmployee(data.employee);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault(); setError("");
    if (!employee) { setError("Vui lòng kiểm tra số danh bộ trước."); return; }
    if (!/^\d{4}$/.test(pin)) { setError("PIN phải gồm đúng 4 chữ số."); return; }
    if (requiresWorkArea && !workArea) { setError("Vui lòng chọn khu vực sử dụng."); return; }
    if (requiresWorkArea && workArea === "Khác" && !note.trim()) { setError("Chọn 'Khác' thì phải nhập nội dung công việc."); return; }
    setLoading(true);
    const res = await fetch("/api/fuel/submit", { method:"POST", headers:{"content-type":"application/json"}, body:JSON.stringify({ token, employee_no:sdb, pin, liters, work_area:workArea || null, note:note || null, request_id:requestId }) });
    const data = await res.json().catch(()=>({})); setLoading(false);
    if (!res.ok) { setError(data.error || "Không thể ghi nhận giao dịch"); return; }
    setSaved(data.transaction);
  }

  function reset() { setSdb(""); setEmployee(null); setPin(""); setLiters(""); setWorkArea(""); setNote(""); setError(""); setSaved(null); }

  if (saved) return <div>
    <div className="alert alert-success"><strong>Đã ghi nhận thành công.</strong></div>
    <div className="spacer" />
    <div className="kv"><div>Đối tượng</div><strong>{consumerName}</strong><div>Người nhận</div><strong>{saved.employee_name}</strong><div>Số lượng</div><strong>{new Intl.NumberFormat("vi-VN").format(saved.liters)} L</strong></div>
    <div className="spacer" /><Button onClick={reset} style={{ width:"100%" }}>Ghi nhận lần khác</Button>
  </div>;

  return <form onSubmit={submit} style={{ display:"grid", gap:14 }}>
    <div><label className="label">Số danh bộ</label><div className="actions" style={{ flexWrap:"nowrap" }}><Input value={sdb} onChange={e=>{ setSdb(e.target.value.replace(/\D/g,"").slice(0,5)); setEmployee(null); }} inputMode="numeric" placeholder="Ví dụ: 06136" maxLength={5} /><Button type="button" variant="secondary" onClick={lookup} disabled={loading}>Kiểm tra</Button></div></div>
    {employee && <div className="alert alert-success"><strong>{employee.full_name}</strong><br/><span style={{ fontSize:13 }}>Đơn vị gốc: {employee.unit_code}</span></div>}
    <div><label className="label">PIN 4 số</label><Input value={pin} onChange={e=>setPin(e.target.value.replace(/\D/g,"").slice(0,4))} inputMode="numeric" type="password" maxLength={4} disabled={!employee} /></div>
    <div><label className="label">Số lít dầu</label><Input value={liters} onChange={e=>setLiters(e.target.value)} inputMode="decimal" placeholder="Nhập số lít" required disabled={!employee} /></div>
    {requiresWorkArea && <div><label className="label">Khu vực sử dụng *</label><select className="select" value={workArea} onChange={e=>setWorkArea(e.target.value)} disabled={!employee}><option value="">-- Chọn khu vực --</option>{WORK_AREAS.map(x=><option key={x} value={x}>{x}</option>)}</select></div>}
    <div><label className="label">Ghi chú{requiresWorkArea && workArea === "Khác" ? " *" : ""}</label><textarea className="textarea" rows={3} value={note} onChange={e=>setNote(e.target.value)} placeholder={requiresWorkArea ? "Nội dung công việc (nếu cần)" : "Không bắt buộc"} disabled={!employee} /></div>
    {error && <div className="alert alert-error">{error}</div>}
    <Button type="submit" disabled={!employee || loading} style={{ width:"100%", minHeight:46 }}>{loading ? "Đang lưu..." : "XÁC NHẬN LÃNH DẦU"}</Button>
  </form>;
}
