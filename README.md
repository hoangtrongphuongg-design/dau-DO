# DẦU XSC V1.0.8

Web theo dõi lượng dầu Xưởng Sửa chữa nhận trực tiếp từ bồn dầu Xưởng Clinker và sử dụng ngay cho xe/thiết bị/mục đích của XSC.

## Stack
Next.js 15 + TypeScript + Tailwind CSS v4 + Neon PostgreSQL + Vercel.

## Cập nhật V1.0.8
- Sửa lỗi trang **Giao dịch** sau V1.0.6: view `fuel_transactions_effective` cũ được tạo trước khi thêm các cột `entry_method`, `created_by_admin_id`, `manual_reason`, nên truy vấn `t.entry_method` có thể làm `/transactions` lỗi server.
- Trang giao dịch, chi tiết giao dịch, API chỉnh sửa và Excel hiện đọc trực tiếp bảng giao dịch + trạng thái hiệu lực qua `LATERAL`, không phụ thuộc vào việc view có đang giữ schema cũ hay không.
- Bổ sung `db/patch-v1.0.8.sql` để tái tạo view đúng schema hiện tại. Patch không xóa dữ liệu.
- Sửa `db/schema.sql` và `db/init.sql`: view chỉ được tạo **sau khi** toàn bộ cột giao dịch đã tồn tại, tránh tái phát khi khởi tạo database mới.
- Trang Giao dịch xử lý rõ trạng thái **0 giao dịch**, không giả định phải có bản ghi.
- Bổ sung error boundary cho khu vực Admin để lỗi đọc dữ liệu không còn hiện màn hình Vercel trắng khó chẩn đoán.
- Giao dịch **Admin bổ sung** có `request_id` chống ghi trùng khi mạng chập chờn hoặc người dùng gửi lại cùng yêu cầu.
- Xuất Excel có phòng vệ **Formula Injection** cho các cột text/ghi chú.
- API chỉnh sửa giao dịch kiểm tra UUID đầu vào trước khi truy vấn.
- Giữ nguyên QR cố định theo thiết bị, CBCNV/PIN, phân quyền XSC, ngân sách năm, đơn giá tháng và toàn bộ dữ liệu hiện tại.

## Database hiện tại đang chạy V1.0.6/V1.0.7
Không chạy lại `db/init.sql`.

Sau khi cập nhật code, chạy **một lần** file:

`db/patch-v1.0.8.sql`

Patch chỉ tái tạo view `fuel_transactions_effective`; không xóa giao dịch, CBCNV, QR, ngân sách hay đơn giá.

## Biến môi trường Vercel
```env
DATABASE_URL=postgresql://...
SESSION_SECRET=chuoi-ngau-nhien-toi-thieu-32-ky-tu
APP_URL=https://dau-diesel.vercel.app
```

## Cập nhật GitHub/Vercel
1. Giải nén ZIP.
2. Ghi đè toàn bộ nội dung repository hiện tại.
3. Commit + Push lên `main`.
4. Vercel build/deploy.
5. Vào Neon SQL Editor và chạy `db/patch-v1.0.8.sql` một lần.
6. Kiểm tra `/dashboard`, `/transactions`, `/finance`, `/reports`.

## Database mới hoàn toàn
Chạy `db/init.sql`, sau đó tạo Admin bằng `db/create-admin.sql`.

## QR
Mỗi thiết bị có một QR cố định. Sửa tên/vị trí/trạng thái không đổi token QR.

## Lưu ý dữ liệu lịch sử
V1.0.8 chưa tự nạp dữ liệu lịch sử 2025–2026. Dữ liệu lịch sử sẽ được chuẩn hóa và import ở bước riêng sau khi phiên bản này kiểm thử ổn định.
