"use client";

import { useDeferredValue, useMemo, useState } from "react";
import { Search, Users, X } from "lucide-react";
import { EmployeeActions } from "@/components/employee-actions";

export type EmployeeRow = {
  id: string;
  employee_no: string;
  full_name: string;
  job_title: string;
  unit_code: string;
  active: boolean;
};

// Bỏ dấu tiếng Việt để gõ "nguyen van a" vẫn tìm được "Nguyễn Văn A".
function normalize(s: string) {
  return s.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/g, "d").replace(/Đ/g, "D").toLowerCase().replace(/\s+/g, " ").trim();
}

export function EmployeeList({ employees }: { employees: EmployeeRow[] }) {
  const [query, setQuery] = useState("");
  const deferred = useDeferredValue(query);

  const indexed = useMemo(() => employees.map(e => ({ e, key: normalize(`${e.full_name} ${e.employee_no}`) })), [employees]);
  const q = normalize(deferred);
  const rows = q ? indexed.filter(x => x.key.includes(q)).map(x => x.e) : employees;

  return (
    <section className="card">
      <div className="card-header employee-list-header">
        <div className="employee-list-title">
          <span className="quick-icon"><Users size={20} aria-hidden="true" /></span>
          <strong>Danh sách CBCNV ({employees.length})</strong>
        </div>
        <div className="employee-search" role="search">
          <label htmlFor="employee-search" className="sr-only">Tìm nhanh CBCNV theo tên hoặc SDB</label>
          <Search size={18} className="employee-search-icon" aria-hidden="true" />
          <input
            id="employee-search"
            type="search"
            className="input"
            value={query}
            onChange={e => setQuery(e.target.value)}
            onKeyDown={e => { if (e.key === "Escape") setQuery(""); }}
            placeholder="Tìm nhanh theo tên hoặc SDB"
            autoComplete="off"
            spellCheck={false}
          />
          {query && (
            <button type="button" className="employee-search-clear" onClick={() => setQuery("")} aria-label="Xóa nội dung tìm kiếm">
              <X size={16} aria-hidden="true" />
            </button>
          )}
        </div>
      </div>
      {q && (
        <div className="employee-search-result" aria-live="polite">
          Tìm thấy <strong>{rows.length}</strong> / {employees.length} CBCNV
        </div>
      )}
      <div className="table-wrap"><table><thead><tr><th>SDB</th><th>Họ tên</th><th>Đơn vị gốc</th><th>Chức danh</th><th>Trạng thái</th><th></th></tr></thead><tbody>
        {rows.map(e => <tr key={e.id}><td><strong>{e.employee_no}</strong></td><td>{e.full_name}</td><td>{e.unit_code}</td><td>{e.job_title || "-"}</td><td>{e.active ? <span className="badge badge-ok">Đang dùng</span> : <span className="badge badge-danger">Đã khóa</span>}</td><td><EmployeeActions id={e.id} active={e.active} /></td></tr>)}
        {rows.length === 0 && (
          <tr><td colSpan={6} className="employee-search-empty">
            Không tìm thấy CBCNV nào khớp “{query.trim()}”. Kiểm tra lại chính tả hoặc thử tìm theo SDB.
            <div><button type="button" className="btn btn-secondary" onClick={() => setQuery("")}>Xóa tìm kiếm</button></div>
          </td></tr>
        )}
      </tbody></table></div>
    </section>
  );
}
