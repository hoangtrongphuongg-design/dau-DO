-- DẦU XSC V1.0.8
-- Sửa view giao dịch sau khi V1.0.6 bổ sung các cột entry_method,
-- created_by_admin_id và manual_reason.
-- Patch idempotent, không xóa giao dịch, CBCNV, QR, ngân sách hay đơn giá.

BEGIN;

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

COMMIT;
