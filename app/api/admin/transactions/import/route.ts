import { NextResponse } from "next/server";
import { createHash } from "node:crypto";
import ExcelJS from "exceljs";
import { getAdmin } from "@/lib/auth";
import { sql } from "@/lib/db";
import { audit } from "@/lib/audit";
import { parseVietnamDateTimeLocal } from "@/lib/time";

export const runtime = "nodejs";
export const maxDuration = 60;

const MAX_FILE_BYTES = 4 * 1024 * 1024;
const MAX_ROWS = 3000;
const INSERT_CHUNK = 400;
const DEFAULT_REASON = "Cập nhật lịch sử bởi admin - nhập từ file Excel";

type FieldKey = "date" | "time" | "sdb" | "name" | "consumer" | "liters" | "area" | "note";
type RowStatus = "ok" | "error" | "duplicate";
type ParsedRow = {
  row: number;
  dateText: string;
  sdb: string;
  name: string;
  consumer: string;
  liters: number | null;
  area: string;
  note: string;
  status: RowStatus;
  message: string;
  // dữ liệu đã xác thực, chỉ dùng phía server
  occurredAt?: string;
  employeeId?: string;
  employeeUnitId?: string;
  consumerId?: string;
  ownerUnitId?: string;
  key?: string;
};

/* ---------- Chuẩn hoá ---------- */
function norm(v: unknown) {
  return String(v ?? "")
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d").replace(/Đ/g, "d")
    .toLowerCase().replace(/[*()\[\]:.]/g, " ").replace(/\s+/g, " ").trim();
}
function sdbKey(v: string) { return v.replace(/\s+/g, "").replace(/^0+(?=\d)/, ""); }

function cellValue(v: ExcelJS.CellValue): unknown {
  if (v === null || v === undefined) return null;
  if (v instanceof Date) return v;
  if (typeof v === "object") {
    const o = v as unknown as Record<string, unknown>;
    if ("result" in o) return cellValue(o.result as ExcelJS.CellValue);
    if ("richText" in o && Array.isArray(o.richText)) return (o.richText as Array<{ text: string }>).map(t => t.text).join("");
    if ("text" in o) return String(o.text ?? "");
    if ("error" in o) return null;
    return null;
  }
  return v;
}
function textOf(v: unknown) {
  if (v === null || v === undefined) return "";
  if (v instanceof Date) return v.toISOString();
  if (typeof v === "number") return Number.isInteger(v) ? String(v) : String(v);
  return String(v).trim();
}

const HEADER_RULES: Array<[FieldKey, RegExp]> = [
  ["time", /^(gio|gio nhan|gio thuc nhan)$/],
  ["date", /^(ngay|ngay nhan|ngay thuc nhan|ngay thang|thoi diem|thoi diem thuc te|thoi gian|ngay gio)/],
  ["sdb", /^(sdb|so danh bo|ma nv|ma nhan vien|so db)/],
  ["name", /^(ho ten|ho va ten|nguoi nhan|ten cbcnv|cbcnv)/],
  ["consumer", /^(thiet bi|doi tuong|muc dich|xe|phuong tien)/],
  ["liters", /^(so lit|so luong|lit)/],
  ["area", /^(khu vuc)/],
  ["note", /^(ghi chu)/],
];

function detectHeader(ws: ExcelJS.Worksheet) {
  const last = Math.min(ws.rowCount, 15);
  for (let r = 1; r <= last; r++) {
    const map: Partial<Record<FieldKey, number>> = {};
    ws.getRow(r).eachCell({ includeEmpty: false }, (cell, col) => {
      const h = norm(cellValue(cell.value));
      if (!h) return;
      for (const [key, re] of HEADER_RULES) {
        if (map[key] === undefined && re.test(h)) { map[key] = col; break; }
      }
    });
    if (map.date !== undefined && map.liters !== undefined && (map.sdb !== undefined || map.name !== undefined)) return { headerRow: r, map };
  }
  return null;
}

/* ---------- Ngày giờ ---------- */
type Ymdhm = { y: number; m: number; d: number; hh: number; mm: number; hasTime: boolean };
function fromSerial(n: number): Date { return new Date(Math.round((n - 25569) * 86400000)); }
function parseDateCell(v: unknown): Ymdhm | null {
  if (v === null || v === undefined || v === "") return null;
  let d: Date | null = null;
  if (v instanceof Date) d = v;
  else if (typeof v === "number" && v > 1 && v < 100000) d = fromSerial(v);
  if (d) {
    if (Number.isNaN(d.getTime())) return null;
    const hh = d.getUTCHours(), mm = d.getUTCMinutes();
    return { y: d.getUTCFullYear(), m: d.getUTCMonth() + 1, d: d.getUTCDate(), hh, mm, hasTime: hh !== 0 || mm !== 0 };
  }
  const s = String(v).trim();
  let m = s.match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{2,4})(?:[ T]+(\d{1,2})[:hH](\d{2}))?/);
  if (m) {
    const y = Number(m[3].length === 2 ? `20${m[3]}` : m[3]);
    return { y, m: Number(m[2]), d: Number(m[1]), hh: Number(m[4] || 0), mm: Number(m[5] || 0), hasTime: Boolean(m[4]) };
  }
  m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})(?:[ T]+(\d{1,2}):(\d{2}))?/);
  if (m) return { y: Number(m[1]), m: Number(m[2]), d: Number(m[3]), hh: Number(m[4] || 0), mm: Number(m[5] || 0), hasTime: Boolean(m[4]) };
  return null;
}
function parseTimeCell(v: unknown): { hh: number; mm: number } | null {
  if (v === null || v === undefined || v === "") return null;
  if (v instanceof Date) return { hh: v.getUTCHours(), mm: v.getUTCMinutes() };
  if (typeof v === "number") {
    const frac = v % 1; const total = Math.round(frac * 24 * 60);
    return { hh: Math.floor(total / 60) % 24, mm: total % 60 };
  }
  const m = String(v).trim().match(/^(\d{1,2})\s*[:hH]\s*(\d{0,2})/);
  if (!m) return null;
  return { hh: Number(m[1]), mm: Number(m[2] || 0) };
}
const pad = (n: number) => String(n).padStart(2, "0");
function validYmd(p: Ymdhm) {
  if (p.y < 2000 || p.y > 2100 || p.m < 1 || p.m > 12 || p.d < 1 || p.d > 31 || p.hh > 23 || p.mm > 59) return false;
  const t = new Date(Date.UTC(p.y, p.m - 1, p.d));
  return t.getUTCMonth() === p.m - 1 && t.getUTCDate() === p.d;
}

function litersOf(v: unknown) {
  if (v === null || v === undefined || v === "") return null;
  const n = typeof v === "number" ? v : Number(String(v).replace(/\s/g, "").replace(",", "."));
  return Number.isFinite(n) && n > 0 ? Math.round(n * 100) / 100 : null;
}

function requestIdFor(fileHash: string, row: number) {
  const h = createHash("sha256").update(`excel-import|${fileHash}|${row}`).digest("hex");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-a${h.slice(17, 20)}-${h.slice(20, 32)}`;
}

/* ---------- File mẫu ---------- */
export async function GET() {
  const admin = await getAdmin();
  if (!admin) return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });
  const [consumers, employees] = await Promise.all([
    sql`SELECT c.name,c.requires_work_area FROM fuel_consumers c JOIN units u ON u.id=c.owner_unit_id WHERE c.active=true AND u.code='XSC' ORDER BY c.name`,
    sql`SELECT e.employee_no,e.full_name,u.code AS unit_code FROM employees e JOIN units u ON u.id=e.unit_id WHERE e.active=true ORDER BY e.full_name`,
  ]);
  const wb = new ExcelJS.Workbook();
  wb.creator = "DẦU XSC";
  const ws = wb.addWorksheet("Nhập liệu", { views: [{ state: "frozen", ySplit: 1 }] });
  ws.columns = [
    { header: "Ngày nhận *", key: "date", width: 14 },
    { header: "Giờ", key: "time", width: 9 },
    { header: "SDB *", key: "sdb", width: 10 },
    { header: "Họ tên (tham khảo)", key: "name", width: 26 },
    { header: "Thiết bị / mục đích *", key: "consumer", width: 34 },
    { header: "Số lít *", key: "liters", width: 10 },
    { header: "Khu vực", key: "area", width: 14 },
    { header: "Ghi chú", key: "note", width: 30 },
  ];
  const head = ws.getRow(1);
  head.font = { bold: true, color: { argb: "FFFFFFFF" } };
  head.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF00498F" } };
  head.height = 22;
  const sampleEmp = employees[0];
  const sampleConsumer = consumers[0];
  const example = ws.addRow({
    date: new Date(Date.UTC(2026, 11, 1)), time: "08:30", sdb: sampleEmp ? String(sampleEmp.employee_no) : "17039",
    name: sampleEmp ? String(sampleEmp.full_name) : "", consumer: sampleConsumer ? String(sampleConsumer.name) : "", liters: 50, area: "", note: "Dòng ví dụ - xoá trước khi nhập",
  });
  example.font = { italic: true, color: { argb: "FF7B8898" } };
  ws.getColumn("date").numFmt = "dd/mm/yyyy";
  ws.getColumn("sdb").numFmt = "@";
  ws.getColumn("time").numFmt = "@";

  const list = wb.addWorksheet("Danh mục");
  list.columns = [
    { header: "Thiết bị / mục đích", key: "consumer", width: 36 }, { header: "Bắt buộc khu vực", key: "area", width: 16 }, { header: "", key: "gap", width: 4 },
    { header: "SDB", key: "sdb", width: 10 }, { header: "Họ tên", key: "name", width: 28 }, { header: "Đơn vị", key: "unit", width: 10 },
  ];
  list.getRow(1).font = { bold: true };
  const n = Math.max(consumers.length, employees.length);
  for (let i = 0; i < n; i++) {
    const c = consumers[i], e = employees[i];
    list.addRow({ consumer: c ? String(c.name) : "", area: c ? (c.requires_work_area ? "Có" : "") : "", sdb: e ? String(e.employee_no) : "", name: e ? String(e.full_name) : "", unit: e ? String(e.unit_code) : "" });
  }
  list.getColumn("sdb").numFmt = "@";
  if (consumers.length) {
    for (let r = 2; r <= 3001; r++) {
      ws.getCell(`E${r}`).dataValidation = { type: "list", allowBlank: true, showErrorMessage: false, formulae: [`'Danh mục'!$A$2:$A$${consumers.length + 1}`] };
    }
  }

  const guide = wb.addWorksheet("Hướng dẫn");
  guide.getColumn(1).width = 110;
  [
    "HƯỚNG DẪN NHẬP GIAO DỊCH TỪ EXCEL",
    "1. Nhập mỗi lần nhận dầu trên một dòng ở sheet \"Nhập liệu\" (tối đa 3.000 dòng / file, file ≤ 4 MB). Xoá dòng ví dụ màu xám.",
    "2. Ngày nhận: kiểu ngày của Excel hoặc dạng dd/mm/yyyy. Giờ: tuỳ chọn (hh:mm); bỏ trống thì hệ thống ghi 00:00.",
    "3. SDB: số danh bộ đúng như trên hệ thống (xem sheet \"Danh mục\"). Nếu bỏ trống SDB, hệ thống tìm theo Họ tên (phải trùng khớp đầy đủ).",
    "4. Thiết bị / mục đích: chọn từ danh sách thả xuống (đúng tên trong sheet \"Danh mục\"). Có thể bỏ trống nếu chọn \"Thiết bị mặc định\" khi nhập.",
    "5. Số lít > 0. Khu vực bắt buộc với thiết bị có ghi \"Có\" ở cột \"Bắt buộc khu vực\".",
    "6. Sau khi chọn file, hệ thống kiểm tra trước và báo lỗi từng dòng; chỉ các dòng hợp lệ mới được ghi. Dòng trùng với giao dịch đã có sẽ được bỏ qua.",
  ].forEach((t, i) => { const row = guide.addRow([t]); if (i === 0) row.font = { bold: true, size: 13 }; row.alignment = { wrapText: true }; });

  const buffer = await wb.xlsx.writeBuffer();
  return new NextResponse(new Uint8Array(buffer), {
    headers: {
      "content-type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "content-disposition": `attachment; filename="MAU-NHAP-GIAO-DICH-DAU-XSC.xlsx"`,
      "cache-control": "no-store",
    },
  });
}

/* ---------- Kiểm tra / ghi dữ liệu ---------- */
export async function POST(req: Request) {
  const admin = await getAdmin();
  if (!admin) return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });

  let form: FormData;
  try { form = await req.formData(); } catch { return NextResponse.json({ error: "Không đọc được dữ liệu gửi lên" }, { status: 400 }); }
  const file = form.get("file");
  const mode = String(form.get("mode") || "preview") === "commit" ? "commit" : "preview";
  const reason = String(form.get("reason") || "").trim() || DEFAULT_REASON;
  const defaultConsumerId = String(form.get("default_consumer") || "").trim();
  const skipDuplicates = String(form.get("skip_duplicates") ?? "1") !== "0";
  if (!(file instanceof File)) return NextResponse.json({ error: "Chưa chọn file Excel" }, { status: 400 });
  if (!/\.xlsx$/i.test(file.name)) return NextResponse.json({ error: "Chỉ nhận file .xlsx (Excel 2007 trở lên). Nếu là .xls, hãy mở và lưu lại dạng .xlsx." }, { status: 400 });
  if (file.size > MAX_FILE_BYTES) return NextResponse.json({ error: "File lớn hơn 4 MB. Hãy chia nhỏ file (ví dụ theo tháng) rồi nhập từng phần." }, { status: 400 });
  if (reason.length < 3 || reason.length > 500) return NextResponse.json({ error: "Lý do nhập phải từ 3 đến 500 ký tự" }, { status: 400 });

  const bytes = Buffer.from(await file.arrayBuffer());
  const fileHash = createHash("sha256").update(bytes).digest("hex");
  const wb = new ExcelJS.Workbook();
  try { await wb.xlsx.load(bytes as unknown as ArrayBuffer); } catch { return NextResponse.json({ error: "Không mở được file. Hãy kiểm tra file có đúng định dạng .xlsx không." }, { status: 400 }); }

  let found: { ws: ExcelJS.Worksheet; headerRow: number; map: Partial<Record<FieldKey, number>> } | null = null;
  const sheets = [...wb.worksheets].sort((a, b) => (a.name === "Nhập liệu" ? -1 : b.name === "Nhập liệu" ? 1 : 0));
  for (const ws of sheets) { const h = detectHeader(ws); if (h) { found = { ws, ...h }; break; } }
  if (!found) return NextResponse.json({ error: "Không tìm thấy dòng tiêu đề. File cần có các cột: Ngày nhận, SDB (hoặc Họ tên), Số lít. Hãy dùng file mẫu." }, { status: 400 });

  const [consumers, employees, xscRows, sources] = await Promise.all([
    sql`SELECT id,name,owner_unit_id,requires_work_area FROM fuel_consumers WHERE active=true`,
    sql`SELECT e.id,e.employee_no,e.full_name,e.unit_id FROM employees e WHERE e.active=true`,
    sql`SELECT id FROM units WHERE code='XSC' AND active=true LIMIT 1`,
    sql`SELECT id FROM fuel_sources WHERE code='XCL_MAIN_TANK' AND active=true LIMIT 1`,
  ]);
  if (!xscRows.length || !sources.length) return NextResponse.json({ error: "Thiếu cấu hình nguồn dầu hoặc XSC" }, { status: 500 });
  const xscId = String(xscRows[0].id);

  const consumerByName = new Map<string, Record<string, unknown>>();
  for (const c of consumers) consumerByName.set(norm(c.name), c);
  const defaultConsumer = defaultConsumerId ? consumers.find(c => String(c.id) === defaultConsumerId) : undefined;
  if (defaultConsumerId && !defaultConsumer) return NextResponse.json({ error: "Thiết bị mặc định không hợp lệ" }, { status: 400 });

  const empBySdb = new Map<string, Record<string, unknown>[]>();
  const empByName = new Map<string, Record<string, unknown>[]>();
  for (const e of employees) {
    const k = sdbKey(String(e.employee_no)); empBySdb.set(k, [...(empBySdb.get(k) || []), e]);
    const n = norm(e.full_name); empByName.set(n, [...(empByName.get(n) || []), e]);
  }

  const { ws, headerRow, map } = found;
  const get = (row: ExcelJS.Row, key: FieldKey) => (map[key] === undefined ? null : cellValue(row.getCell(map[key]!).value));
  const rows: ParsedRow[] = [];
  const nowPlusDay = Date.now() + 86400000;

  for (let r = headerRow + 1; r <= ws.rowCount; r++) {
    const row = ws.getRow(r);
    const rawDate = get(row, "date"), rawSdb = get(row, "sdb"), rawName = get(row, "name"), rawConsumer = get(row, "consumer"), rawLiters = get(row, "liters");
    const area = textOf(get(row, "area")), note = textOf(get(row, "note"));
    if ([rawDate, rawSdb, rawName, rawConsumer, rawLiters].every(v => v === null || v === "" )) continue;
    if (/dong vi du/.test(norm(note))) continue;
    if (rows.length >= MAX_ROWS) return NextResponse.json({ error: `File có hơn ${MAX_ROWS.toLocaleString("vi-VN")} dòng dữ liệu. Hãy chia nhỏ file rồi nhập từng phần.` }, { status: 400 });

    const out: ParsedRow = { row: r, dateText: "", sdb: textOf(rawSdb), name: textOf(rawName), consumer: textOf(rawConsumer), liters: litersOf(rawLiters), area, note, status: "ok", message: "" };
    const errors: string[] = [];

    const p = parseDateCell(rawDate);
    if (p && !p.hasTime) { const t = parseTimeCell(get(row, "time")); if (t) { p.hh = t.hh; p.mm = t.mm; } }
    if (!p || !validYmd(p)) errors.push("Ngày không hợp lệ (dùng dd/mm/yyyy)");
    else {
      out.dateText = `${pad(p.d)}/${pad(p.m)}/${p.y}${p.hh || p.mm ? ` ${pad(p.hh)}:${pad(p.mm)}` : ""}`;
      const iso = parseVietnamDateTimeLocal(`${p.y}-${pad(p.m)}-${pad(p.d)}T${pad(p.hh)}:${pad(p.mm)}`);
      if (!iso) errors.push("Ngày không hợp lệ");
      else if (new Date(iso).getTime() > nowPlusDay) errors.push("Ngày ở tương lai");
      else out.occurredAt = iso;
    }

    let emp: Record<string, unknown> | undefined;
    if (out.sdb) {
      const list = empBySdb.get(sdbKey(out.sdb)) || [];
      if (list.length === 1) emp = list[0];
      else if (list.length > 1) errors.push(`SDB ${out.sdb} trùng nhiều người`);
      else errors.push(`Không tìm thấy SDB ${out.sdb}`);
    } else if (out.name) {
      const list = empByName.get(norm(out.name)) || [];
      if (list.length === 1) emp = list[0];
      else if (list.length > 1) errors.push(`Họ tên "${out.name}" trùng nhiều người, cần nhập SDB`);
      else errors.push(`Không tìm thấy CBCNV "${out.name}"`);
    } else errors.push("Thiếu SDB");
    if (emp) { out.employeeId = String(emp.id); out.employeeUnitId = String(emp.unit_id); out.sdb = String(emp.employee_no); out.name = String(emp.full_name); }

    const c = out.consumer ? consumerByName.get(norm(out.consumer)) : defaultConsumer;
    if (!c) errors.push(out.consumer ? `Không có thiết bị "${out.consumer}"` : "Thiếu thiết bị / mục đích");
    else {
      out.consumer = String(c.name); out.consumerId = String(c.id); out.ownerUnitId = String(c.owner_unit_id);
      if (out.ownerUnitId !== xscId) errors.push("Thiết bị không thuộc XSC");
      if (Boolean(c.requires_work_area) && !area) errors.push("Thiếu khu vực");
    }
    if (out.liters === null) errors.push("Số lít phải > 0");
    if (area.length > 120) errors.push("Khu vực quá dài");
    if (note.length > 500) errors.push("Ghi chú quá dài");

    if (errors.length) { out.status = "error"; out.message = errors.join("; "); }
    rows.push(out);
  }
  if (!rows.length) return NextResponse.json({ error: "File không có dòng dữ liệu nào dưới dòng tiêu đề." }, { status: 400 });

  // Quyền XSC cho CBCNV ngoài XSC
  const outsideIds = [...new Set(rows.filter(r => r.status === "ok" && r.employeeUnitId !== xscId).map(r => r.employeeId!))];
  if (outsideIds.length) {
    const auths = await sql`SELECT employee_id,valid_from,valid_to FROM unit_authorizations WHERE unit_id=${xscId}::uuid AND revoked_at IS NULL AND employee_id = ANY(${outsideIds}::uuid[])`;
    for (const r of rows) {
      if (r.status !== "ok" || r.employeeUnitId === xscId) continue;
      const t = new Date(r.occurredAt!).getTime();
      const ok = auths.some(a => String(a.employee_id) === r.employeeId && new Date(String(a.valid_from)).getTime() <= t && new Date(String(a.valid_to)).getTime() >= t);
      if (!ok) { r.status = "error"; r.message = "CBCNV ngoài XSC không có quyền XSC tại thời điểm này"; }
    }
  }

  // Trùng lặp: trong file và với dữ liệu đã có
  const valid = rows.filter(r => r.status === "ok");
  for (const r of valid) r.key = `${r.employeeId}|${r.consumerId}|${new Date(r.occurredAt!).getTime()}|${r.liters!.toFixed(2)}`;
  if (valid.length) {
    const times = valid.map(r => new Date(r.occurredAt!).getTime());
    const minT = new Date(Math.min(...times)).toISOString(), maxT = new Date(Math.max(...times)).toISOString();
    const empIds = [...new Set(valid.map(r => r.employeeId!))];
    const existing = await sql`SELECT receiver_employee_id,consumer_id,occurred_at,liters FROM fuel_transactions WHERE occurred_at BETWEEN ${minT}::timestamptz AND ${maxT}::timestamptz AND receiver_employee_id = ANY(${empIds}::uuid[])`;
    const have = new Set(existing.map(e => `${e.receiver_employee_id}|${e.consumer_id}|${new Date(String(e.occurred_at)).getTime()}|${Number(e.liters).toFixed(2)}`));
    const seen = new Set<string>();
    for (const r of valid) {
      if (have.has(r.key!)) { r.status = "duplicate"; r.message = "Đã có giao dịch giống hệt trên hệ thống"; }
      else if (seen.has(r.key!)) { r.status = "duplicate"; r.message = "Trùng với một dòng phía trên trong file"; }
      seen.add(r.key!);
    }
  }

  const summary = {
    total: rows.length,
    ok: rows.filter(r => r.status === "ok").length,
    errors: rows.filter(r => r.status === "error").length,
    duplicates: rows.filter(r => r.status === "duplicate").length,
    liters: Math.round(rows.filter(r => r.status === "ok").reduce((s, r) => s + (r.liters || 0), 0) * 100) / 100,
    sheet: ws.name,
  };
  const publicRows = rows.map(r => ({ row: r.row, dateText: r.dateText, sdb: r.sdb, name: r.name, consumer: r.consumer, liters: r.liters, area: r.area, note: r.note, status: r.status, message: r.message }));

  if (mode === "preview") return NextResponse.json({ ok: true, summary, rows: publicRows });

  const toInsert = rows.filter(r => r.status === "ok" || (!skipDuplicates && r.status === "duplicate"));
  if (!toInsert.length) return NextResponse.json({ error: "Không có dòng hợp lệ nào để nhập." }, { status: 400 });

  const sourceId = String(sources[0].id);
  let inserted = 0;
  for (let i = 0; i < toInsert.length; i += INSERT_CHUNK) {
    const part = toInsert.slice(i, i + INSERT_CHUNK);
    const res = await sql`
      INSERT INTO fuel_transactions(request_id,source_id,consumer_id,receiver_employee_id,receiver_home_unit_id,consumer_owner_unit_id,liters,work_area,note,occurred_at,entry_method,created_by_admin_id,manual_reason)
      SELECT x.request_id,${sourceId}::uuid,x.consumer_id,x.employee_id,x.home_unit_id,x.owner_unit_id,x.liters,x.work_area,x.note,x.occurred_at,'admin_manual',${admin.id}::uuid,${reason}
      FROM unnest(
        ${part.map(r => requestIdFor(fileHash, r.row))}::uuid[],
        ${part.map(r => r.consumerId!)}::uuid[],
        ${part.map(r => r.employeeId!)}::uuid[],
        ${part.map(r => r.employeeUnitId!)}::uuid[],
        ${part.map(r => r.ownerUnitId!)}::uuid[],
        ${part.map(r => r.liters!)}::numeric[],
        ${part.map(r => r.area || null)}::text[],
        ${part.map(r => r.note || null)}::text[],
        ${part.map(r => r.occurredAt!)}::timestamptz[]
      ) AS x(request_id,consumer_id,employee_id,home_unit_id,owner_unit_id,liters,work_area,note,occurred_at)
      ON CONFLICT (request_id) DO NOTHING
      RETURNING id`;
    inserted += res.length;
  }

  await audit({
    actorType: "admin", actorId: admin.id, action: "fuel_transaction_excel_import", entityType: "fuel_transaction",
    metadata: { file_name: file.name, file_sha256: fileHash, sheet: ws.name, reason, rows: summary.total, inserted, errors: summary.errors, duplicates: summary.duplicates, skip_duplicates: skipDuplicates },
  });

  return NextResponse.json({ ok: true, summary, inserted, skipped: summary.total - inserted });
}
