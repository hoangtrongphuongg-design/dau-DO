"use client";

// Chọn năm cho trang Giao dịch. Đổi năm thì xóa ô Từ ngày/Đến ngày để lọc đúng theo năm đã chọn.
export function TransactionYearSelect({ years, value }: { years: number[]; value: string }) {
  return (
    <select
      id="tx-year"
      className="select"
      name="year"
      defaultValue={value}
      onChange={e => {
        const form = e.currentTarget.form;
        if (!form) return;
        for (const n of ["from", "to"]) {
          const el = form.elements.namedItem(n);
          if (el instanceof HTMLInputElement) el.value = "";
        }
      }}
    >
      {value === "" && <option value="">Theo khoảng ngày bên dưới</option>}
      {years.map(y => <option key={y} value={String(y)}>Năm {y}</option>)}
      <option value="all">Tất cả các năm</option>
    </select>
  );
}
