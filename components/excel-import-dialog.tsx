"use client";
import { useId, useRef, useState } from "react";
import { AlertTriangle, CheckCircle2, Download, FileSpreadsheet, Upload, X, XCircle } from "lucide-react";
import { ActionModal } from "@/components/ui/action-modal";
import { ConfirmModal } from "@/components/ui/confirm-modal";

type Consumer = { id: string; name: string };
type PreviewRow = { row: number; dateText: string; sdb: string; name: string; consumer: string; liters: number | null; area: string; note: string; status: "ok" | "error" | "duplicate"; message: string };
type Summary = { total: number; ok: number; errors: number; duplicates: number; liters: number; sheet: string };
type Filter = "all" | "error" | "duplicate" | "ok";

const DEFAULT_REASON = "Cập nhật lịch sử bởi admin - nhập từ file Excel";
const SHOW_LIMIT = 300;
const nf = new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 2 });

export function ExcelImportDialog({ consumers }: { consumers: Consumer[] }) {
  const ids = useId();
  const fileRef = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [defaultConsumer, setDefaultConsumer] = useState("");
  const [reason, setReason] = useState(DEFAULT_REASON);
  const [skipDuplicates, setSkipDuplicates] = useState(true);
  const [checking, setChecking] = useState(false);
  const [importing, setImporting] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [error, setError] = useState("");
  const [preview, setPreview] = useState<{ summary: Summary; rows: PreviewRow[] } | null>(null);
  const [filter, setFilter] = useState<Filter>("all");
  const [confirm, setConfirm] = useState(false);
  const [result, setResult] = useState<{ open: boolean; tone: "success" | "error"; title: string; description: string }>({ open: false, tone: "success", title: "", description: "" });

  function reset() { setFile(null); setPreview(null); setError(""); setFilter("all"); if (fileRef.current) fileRef.current.value = ""; }
  function close() { if (checking || importing) return; setOpen(false); reset(); }

  function buildForm(mode: "preview" | "commit", f: File) {
    const fd = new FormData();
    fd.set("file", f); fd.set("mode", mode); fd.set("reason", reason.trim());
    fd.set("default_consumer", defaultConsumer); fd.set("skip_duplicates", skipDuplicates ? "1" : "0");
    return fd;
  }

  async function check(f: File | null = file) {
    if (!f) { setError("Hãy chọn file Excel (.xlsx) trước."); return; }
    if (reason.trim().length < 3) { setError("Lý do nhập phải có ít nhất 3 ký tự."); return; }
    setChecking(true); setError(""); setPreview(null); setFilter("all");
    try {
      const r = await fetch("/api/admin/transactions/import", { method: "POST", body: buildForm("preview", f) });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) { setError(d.error || "Không kiểm tra được file. Vui lòng thử lại."); return; }
      setPreview({ summary: d.summary, rows: d.rows });
      if (d.summary.errors) setFilter("error");
    } catch { setError("Không kết nối được máy chủ. Vui lòng thử lại."); }
    finally { setChecking(false); }
  }

  function onPick(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0] || null;
    setFile(f); setPreview(null); setError("");
    if (f) void check(f);
  }

  async function commit() {
    if (!file) return;
    setImporting(true);
    try {
      const r = await fetch("/api/admin/transactions/import", { method: "POST", body: buildForm("commit", file) });
      const d = await r.json().catch(() => ({}));
      setConfirm(false);
      if (!r.ok) { setResult({ open: true, tone: "error", title: "Không nhập được dữ liệu", description: d.error || "Vui lòng thử lại." }); return; }
      setOpen(false); reset();
      setResult({ open: true, tone: "success", title: `Đã nhập ${nf.format(d.inserted)} giao dịch`, description: d.skipped ? `${nf.format(d.skipped)} dòng lỗi/trùng đã được bỏ qua. Toàn bộ đã lưu audit.` : "Toàn bộ giao dịch đã được ghi nhận và lưu audit." });
    } catch { setConfirm(false); setResult({ open: true, tone: "error", title: "Không kết nối được máy chủ", description: "Vui lòng kiểm tra lại danh sách trước khi nhập lại; các dòng đã ghi sẽ không bị nhập trùng." }); }
    finally { setImporting(false); }
  }

  async function downloadTemplate() {
    setDownloading(true); setError("");
    try {
      const r = await fetch("/api/admin/transactions/import");
      if (!r.ok) { const d = await r.json().catch(() => ({})); setError(d.error || "Không tải được file mẫu."); return; }
      const url = URL.createObjectURL(await r.blob());
      const a = document.createElement("a"); a.href = url; a.download = "MAU-NHAP-GIAO-DICH-DAU-XSC.xlsx"; document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url);
    } catch { setError("Không kết nối được máy chủ."); }
    finally { setDownloading(false); }
  }

  const s = preview?.summary;
  const toImport = s ? s.ok + (skipDuplicates ? 0 : s.duplicates) : 0;
  const shown = (preview?.rows || []).filter(r => filter === "all" || r.status === filter);

  return <>
    <button className="btn btn-secondary" type="button" onClick={() => setOpen(true)}><FileSpreadsheet size={18} aria-hidden />Nhập từ Excel</button>
    {open && <div className="modal-backdrop" onMouseDown={e => { if (e.currentTarget === e.target) close(); }}>
      <section className="action-modal import-modal" role="dialog" aria-modal="true" aria-labelledby={`${ids}-title`} style={{ textAlign: "left" }}>
        <button className="modal-close" type="button" onClick={close} aria-label="Đóng" disabled={checking || importing}><X size={18} /></button>
        <h2 id={`${ids}-title`} className="modal-title">Nhập giao dịch từ Excel</h2>
        <p className="modal-description" style={{ margin: "8px 0 0", maxWidth: "none" }}>Dùng khi cần nhập nhiều giao dịch một lúc (ví dụ dữ liệu sổ theo dõi cũ). Hệ thống kiểm tra từng dòng trước, chỉ ghi các dòng hợp lệ.</p>

        <div className="modal-content">
          <ol className="import-steps">
            <li><span>1</span><div><strong>Tải file mẫu</strong> có sẵn danh sách thiết bị và SDB, điền mỗi lần nhận dầu một dòng.<div style={{ marginTop: 8 }}><button type="button" className="btn btn-secondary" onClick={downloadTemplate} disabled={downloading}><Download size={17} aria-hidden />{downloading ? "Đang tạo file mẫu..." : "Tải file mẫu"}</button></div></div></li>
            <li><span>2</span><div><strong>Chọn file đã điền</strong> (.xlsx, tối đa 3.000 dòng / 4 MB). Cột bắt buộc: Ngày nhận, SDB, Thiết bị, Số lít.</div></li>
          </ol>

          <div className="form-grid" style={{ marginTop: 14 }}>
            <div style={{ gridColumn: "1/-1" }}>
              <label className="label" htmlFor={`${ids}-file`}>File Excel *</label>
              <label className={`import-drop${file ? " has-file" : ""}`} htmlFor={`${ids}-file`}>
                <Upload size={20} aria-hidden />
                <span>{file ? <><strong>{file.name}</strong> · {nf.format(file.size / 1024)} KB — bấm để chọn file khác</> : <>Bấm để chọn file <strong>.xlsx</strong></>}</span>
              </label>
              <input id={`${ids}-file`} ref={fileRef} className="sr-only" type="file" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" onChange={onPick} disabled={checking || importing} />
            </div>
            <div>
              <label className="label" htmlFor={`${ids}-consumer`}>Thiết bị mặc định</label>
              <select id={`${ids}-consumer`} className="select" value={defaultConsumer} onChange={e => { setDefaultConsumer(e.target.value); setPreview(null); }} disabled={checking || importing}>
                <option value="">Không dùng (bắt buộc có cột Thiết bị)</option>
                {consumers.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
              <div className="field-hint">Áp dụng cho các dòng để trống cột Thiết bị.</div>
            </div>
            <div>
              <label className="label" htmlFor={`${ids}-reason`}>Lý do nhập *</label>
              <input id={`${ids}-reason`} className="input" value={reason} onChange={e => setReason(e.target.value)} maxLength={500} disabled={checking || importing} />
              <div className="field-hint">Giữ chữ “Cập nhật lịch sử bởi admin” để giao dịch hiện nhãn “Lịch sử”.</div>
            </div>
          </div>

          {error && <div className="alert alert-error" role="alert" style={{ marginTop: 14 }}>{error}</div>}
          {checking && <div className="import-status" role="status" aria-live="polite"><span className="import-spinner" aria-hidden />Đang đọc và kiểm tra file...</div>}

          {s && preview && <div className="import-preview" aria-live="polite">
            <div className="import-summary">
              <button type="button" className={`import-chip${filter === "all" ? " active" : ""}`} onClick={() => setFilter("all")} aria-pressed={filter === "all"}>Tất cả <b>{nf.format(s.total)}</b></button>
              <button type="button" className={`import-chip chip-ok${filter === "ok" ? " active" : ""}`} onClick={() => setFilter("ok")} aria-pressed={filter === "ok"}><CheckCircle2 size={15} aria-hidden />Hợp lệ <b>{nf.format(s.ok)}</b></button>
              <button type="button" className={`import-chip chip-error${filter === "error" ? " active" : ""}`} onClick={() => setFilter("error")} aria-pressed={filter === "error"}><XCircle size={15} aria-hidden />Lỗi <b>{nf.format(s.errors)}</b></button>
              <button type="button" className={`import-chip chip-dup${filter === "duplicate" ? " active" : ""}`} onClick={() => setFilter("duplicate")} aria-pressed={filter === "duplicate"}><AlertTriangle size={15} aria-hidden />Trùng <b>{nf.format(s.duplicates)}</b></button>
            </div>
            <div className="field-hint" style={{ fontSize: 12 }}>Sheet “{s.sheet}” · Tổng số lít hợp lệ: <strong>{nf.format(s.liters)} L</strong>{s.errors ? " · Sửa các dòng lỗi trong file rồi chọn lại file, hoặc nhập trước các dòng hợp lệ." : ""}</div>
            <div className="table-wrap import-table">
              <table><thead><tr><th>Dòng</th><th>Ngày</th><th>CBCNV</th><th>Thiết bị</th><th>Số lít</th><th>Kết quả</th></tr></thead><tbody>
                {shown.slice(0, SHOW_LIMIT).map(r => <tr key={r.row}>
                  <td>{r.row}</td><td style={{ whiteSpace: "nowrap" }}>{r.dateText || "-"}</td>
                  <td>{r.sdb || "-"}{r.name ? <><br /><strong>{r.name}</strong></> : null}</td>
                  <td>{r.consumer || "-"}{r.area ? <div className="field-hint">{r.area}</div> : null}</td>
                  <td style={{ whiteSpace: "nowrap" }}>{r.liters !== null ? `${nf.format(r.liters)} L` : "-"}</td>
                  <td>{r.status === "ok" ? <span className="badge badge-ok">Hợp lệ</span> : r.status === "duplicate" ? <><span className="badge badge-warn">Trùng</span><div className="import-msg">{r.message}</div></> : <><span className="badge badge-danger">Lỗi</span><div className="import-msg">{r.message}</div></>}</td>
                </tr>)}
                {!shown.length && <tr><td colSpan={6} style={{ textAlign: "center", color: "#718095", padding: "20px 12px" }}>Không có dòng nào ở mục này.</td></tr>}
              </tbody></table>
            </div>
            {shown.length > SHOW_LIMIT && <div className="field-hint">Đang hiển thị {SHOW_LIMIT} / {nf.format(shown.length)} dòng.</div>}
            {s.duplicates > 0 && <label className="import-check"><input type="checkbox" checked={skipDuplicates} onChange={e => setSkipDuplicates(e.target.checked)} />Bỏ qua {nf.format(s.duplicates)} dòng trùng (khuyến nghị)</label>}
          </div>}
        </div>

        <div className="modal-actions" style={{ justifyContent: "flex-end" }}>
          <button className="btn btn-secondary" type="button" onClick={close} disabled={checking || importing}>Đóng</button>
          {preview
            ? <button className="btn btn-primary" type="button" onClick={() => setConfirm(true)} disabled={!toImport || importing}>Nhập {nf.format(toImport)} giao dịch</button>
            : <button className="btn btn-primary" type="button" onClick={() => check()} disabled={!file || checking}>{checking ? "Đang kiểm tra..." : "Kiểm tra file"}</button>}
        </div>
      </section>
    </div>}
    <ConfirmModal open={confirm} title={`Nhập ${nf.format(toImport)} giao dịch?`} description={`Tổng ${nf.format(s?.liters || 0)} L từ file ${file?.name || ""}. Các dòng lỗi${skipDuplicates ? " và dòng trùng" : ""} sẽ bị bỏ qua.`} confirmLabel="Nhập dữ liệu" loading={importing} onCancel={() => setConfirm(false)} onConfirm={commit} />
    <ActionModal open={result.open} tone={result.tone} title={result.title} description={result.description} onClose={() => { const ok = result.tone === "success"; setResult(r => ({ ...r, open: false })); if (ok) window.location.reload(); }} />
  </>;
}
