-- DẦU XSC V1.0.3 - patch an toàn cho database đang chạy
-- Có thể chạy lại nhiều lần. Không thay PIN, QR, giao dịch hoặc mật khẩu Admin.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

INSERT INTO units (code, name) VALUES
  ('BGĐ', 'Ban Giám đốc'),
  ('PTH', 'Phòng Tổng hợp'),
  ('PKT', 'Phòng Kế toán'),
  ('PHC', 'Phòng Hậu cần'),
  ('KTH', 'Phòng Kỹ thuật'),
  ('PAM', 'Phòng An toàn Môi trường'),
  ('PTN', 'Phòng Thí nghiệm'),
  ('XKT', 'Xưởng Khai thác'),
  ('XNL', 'Xưởng Nguyên liệu'),
  ('XCL', 'Xưởng Clinker'),
  ('XXM', 'Xưởng Xi măng'),
  ('XSC', 'Xưởng Sửa chữa')
ON CONFLICT (code) DO UPDATE SET name = EXCLUDED.name;
