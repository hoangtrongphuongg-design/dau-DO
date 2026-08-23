# DẦU XSC V1.0.4

Web theo dõi lượng dầu Xưởng Sửa chữa (XSC) nhận trực tiếp từ bồn dầu Xưởng Clinker và sử dụng ngay cho xe/thiết bị/mục đích công việc.

## V1.0.4 - cập nhật giao diện

- Nhận diện thương hiệu Nhà máy Xi măng Bình Phước theo logo và màu xanh được cung cấp.
- Trang đăng nhập mới, responsive desktop/mobile.
- Giao diện quản trị mới: sidebar, dashboard, card, bảng dữ liệu và menu mobile.
- Form nhận dầu qua QR được tối ưu cho điện thoại:
  - nhập đủ 5 số danh bộ là hệ thống tự tra và hiển thị họ tên;
  - tự chuyển focus sang PIN và số lít;
  - input lớn, bàn phím số, thao tác một tay;
  - thông tin đối tượng QR hiển thị rõ ở đầu trang.
- Tất cả tác vụ quan trọng hiển thị modal giữa màn hình khi thành công/lỗi/xác nhận:
  - nhận dầu;
  - đăng nhập/đăng xuất;
  - thêm/khóa/mở khóa CBCNV, đổi PIN;
  - cấp/thu hồi quyền XSC;
  - tạo lại QR, sao chép link;
  - điều chỉnh/hủy giao dịch;
  - xuất Excel.
- Không thay đổi schema database so với V1.0.3.

## Nâng cấp từ V1.0.3

Nếu V1.0.3 của bạn đã chạy được với Neon/Vercel:

1. Ghi đè toàn bộ source code V1.0.4 lên GitHub.
2. Commit + push.
3. Vercel tự build/deploy.
4. **Không cần chạy lại `db/init.sql` hoặc `db/create-admin.sql`.**
5. Giữ nguyên các Environment Variables hiện có: `DATABASE_URL`, `SESSION_SECRET` và `APP_URL` nếu đang dùng.

## Cài mới

1. Tạo project Neon PostgreSQL.
2. Chạy `db/init.sql` trong Neon SQL Editor.
3. Chạy `db/create-admin.sql` sau khi thay `CHANGE_ME` bằng mật khẩu Admin mong muốn.
4. Push source lên GitHub.
5. Import repo vào Vercel.
6. Cấu hình:
   - `DATABASE_URL`
   - `SESSION_SECRET` (tối thiểu 32 ký tự)
   - `APP_URL` (tùy chọn; nếu không có hệ thống tự nhận URL Vercel)
7. Deploy.

## Stack

- Next.js 15
- TypeScript
- Tailwind CSS v4
- Neon PostgreSQL
- Vercel
- GitHub

## Lưu ý bảo mật

- PIN CBCNV được lưu dạng hash.
- Admin password được lưu dạng hash trong PostgreSQL.
- QR dùng token ngẫu nhiên; có thể rotate token mà không ảnh hưởng lịch sử.
- Session Admin dùng cookie HttpOnly được ký bằng `SESSION_SECRET`.
- Có rate limit cho login Admin, lookup SDB và PIN nhận dầu.
