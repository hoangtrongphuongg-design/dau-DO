-- DẦU XSC V1.0.6
-- Ngân sách năm, đơn giá tháng, nguồn giao dịch thủ công và audit chỉnh sửa.

CREATE TABLE IF NOT EXISTS annual_fuel_budgets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  unit_id uuid NOT NULL REFERENCES units(id),
  budget_year integer NOT NULL CHECK (budget_year BETWEEN 2020 AND 2100),
  amount numeric(16,2) NOT NULL CHECK (amount >= 0),
  note text,
  created_by uuid REFERENCES admin_users(id),
  updated_by uuid REFERENCES admin_users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (unit_id, budget_year)
);

CREATE TABLE IF NOT EXISTS monthly_fuel_prices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  unit_id uuid NOT NULL REFERENCES units(id),
  effective_month date NOT NULL CHECK (effective_month = date_trunc('month', effective_month)::date),
  price_per_liter numeric(14,2) NOT NULL CHECK (price_per_liter > 0),
  note text,
  created_by uuid REFERENCES admin_users(id),
  updated_by uuid REFERENCES admin_users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (unit_id, effective_month)
);

ALTER TABLE fuel_transactions
  ADD COLUMN IF NOT EXISTS entry_method varchar(20) NOT NULL DEFAULT 'qr';

ALTER TABLE fuel_transactions
  ADD COLUMN IF NOT EXISTS created_by_admin_id uuid REFERENCES admin_users(id);

ALTER TABLE fuel_transactions
  ADD COLUMN IF NOT EXISTS manual_reason text;

-- entry_method được kiểm tra ở API; giữ patch idempotent khi chạy lại.


CREATE INDEX IF NOT EXISTS idx_annual_fuel_budgets_unit_year
  ON annual_fuel_budgets(unit_id, budget_year);

CREATE INDEX IF NOT EXISTS idx_monthly_fuel_prices_unit_month
  ON monthly_fuel_prices(unit_id, effective_month DESC);

CREATE INDEX IF NOT EXISTS idx_transactions_entry_method
  ON fuel_transactions(entry_method, occurred_at DESC);
