"use client";

import { CalendarDays } from "lucide-react";
import { useRouter } from "next/navigation";

export function FinanceYearSelect({ year, years }: { year: number; years: number[] }) {
  const router = useRouter();

  return (
    <div className="finance-year-select">
      <CalendarDays size={18} />
      <select
        aria-label="Chọn năm báo cáo"
        value={year}
        onChange={(event) => {
          const nextYear = event.currentTarget.value;
          router.push(`/finance?year=${encodeURIComponent(nextYear)}`);
        }}
      >
        {years.map((item) => (
          <option key={item} value={item}>
            Năm {item}
          </option>
        ))}
      </select>
    </div>
  );
}
