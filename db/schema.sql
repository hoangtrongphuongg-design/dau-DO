CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS units (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code varchar(20) NOT NULL UNIQUE,
  name text,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS admin_users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  username varchar(80) NOT NULL UNIQUE,
  password_hash text NOT NULL,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS employees (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_no varchar(20) NOT NULL UNIQUE,
  full_name text NOT NULL,
  unit_id uuid NOT NULL REFERENCES units(id),
  job_title text,
  pin_hash text NOT NULL,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS fuel_sources (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code varchar(50) NOT NULL UNIQUE,
  name text NOT NULL,
  owner_unit_id uuid REFERENCES units(id),
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS fuel_consumers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code varchar(50) NOT NULL UNIQUE,
  name text NOT NULL,
  owner_unit_id uuid NOT NULL REFERENCES units(id),
  category varchar(20) NOT NULL CHECK (category IN ('vehicle', 'purpose')),
  location text,
  qr_token text NOT NULL UNIQUE,
  requires_work_area boolean NOT NULL DEFAULT false,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS unit_authorizations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id uuid NOT NULL REFERENCES employees(id),
  unit_id uuid NOT NULL REFERENCES units(id),
  valid_from timestamptz NOT NULL,
  valid_to timestamptz NOT NULL,
  note text,
  created_by uuid REFERENCES admin_users(id),
  revoked_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (valid_to > valid_from)
);

CREATE TABLE IF NOT EXISTS fuel_transactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id uuid NOT NULL UNIQUE,
  source_id uuid NOT NULL REFERENCES fuel_sources(id),
  consumer_id uuid NOT NULL REFERENCES fuel_consumers(id),
  receiver_employee_id uuid NOT NULL REFERENCES employees(id),
  receiver_home_unit_id uuid NOT NULL REFERENCES units(id),
  consumer_owner_unit_id uuid NOT NULL REFERENCES units(id),
  liters numeric(12,2) NOT NULL CHECK (liters > 0),
  work_area text,
  note text,
  occurred_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS fuel_transaction_adjustments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  transaction_id uuid NOT NULL REFERENCES fuel_transactions(id),
  action varchar(20) NOT NULL CHECK (action IN ('correct', 'void')),
  corrected_liters numeric(12,2),
  reason text NOT NULL,
  created_by uuid NOT NULL REFERENCES admin_users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (
    (action = 'correct' AND corrected_liters IS NOT NULL AND corrected_liters > 0)
    OR (action = 'void' AND corrected_liters IS NULL)
  )
);

CREATE TABLE IF NOT EXISTS audit_logs (
  id bigserial PRIMARY KEY,
  actor_type varchar(20) NOT NULL,
  actor_id text,
  action text NOT NULL,
  entity_type text NOT NULL,
  entity_id uuid,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS security_failures (
  id bigserial PRIMARY KEY,
  purpose varchar(50) NOT NULL,
  key_hash char(64) NOT NULL,
  failed_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_employees_unit ON employees(unit_id);
CREATE INDEX IF NOT EXISTS idx_authorizations_lookup ON unit_authorizations(employee_id, unit_id, valid_from, valid_to);
CREATE INDEX IF NOT EXISTS idx_transactions_occurred ON fuel_transactions(occurred_at DESC);
CREATE INDEX IF NOT EXISTS idx_transactions_consumer ON fuel_transactions(consumer_id, occurred_at DESC);
CREATE INDEX IF NOT EXISTS idx_transactions_employee ON fuel_transactions(receiver_employee_id, occurred_at DESC);
CREATE INDEX IF NOT EXISTS idx_security_failures_lookup ON security_failures(purpose, key_hash, failed_at DESC);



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

-- View được tạo sau khi đã bổ sung toàn bộ cột giao dịch để tránh schema view cũ.
DROP VIEW IF EXISTS fuel_transactions_effective;

CREATE VIEW fuel_transactions_effective AS
SELECT
  t.*,
  CASE
    WHEN latest.action = 'void' THEN 0::numeric
    WHEN latest.action = 'correct' THEN latest.corrected_liters
    ELSE t.liters
  END AS effective_liters,
  COALESCE(latest.action, 'original') AS effective_status,
  latest.reason AS latest_adjustment_reason,
  latest.created_at AS latest_adjustment_at
FROM fuel_transactions t
LEFT JOIN LATERAL (
  SELECT a.action, a.corrected_liters, a.reason, a.created_at
  FROM fuel_transaction_adjustments a
  WHERE a.transaction_id = t.id
  ORDER BY a.created_at DESC, a.id DESC
  LIMIT 1
) latest ON true;
