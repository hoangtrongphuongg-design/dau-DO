-- DẦU XSC V1 - tạo/cập nhật Admin trong Neon SQL Editor
-- QUAN TRỌNG: trước khi Run, thay CHANGE_ME bằng mật khẩu Admin của bạn.
-- Sau khi chạy xong, có thể đóng tab SQL; mật khẩu chỉ được lưu dưới dạng bcrypt hash.

INSERT INTO admin_users (username, password_hash, active)
VALUES ('admin', crypt('CHANGE_ME', gen_salt('bf', 12)), true)
ON CONFLICT (username) DO UPDATE SET
  password_hash = EXCLUDED.password_hash,
  active = true,
  updated_at = now();
