# DẦU XSC V1.0.6

Web theo dõi lượng dầu Xưởng Sửa chữa nhận trực tiếp từ bồn dầu Xưởng Clinker và sử dụng ngay cho xe/thiết bị/mục đích của XSC.

## Stack
Next.js 15 + TypeScript + Tailwind CSS v4 + Neon PostgreSQL + Vercel.

## Cập nhật V1.0.6
- Thêm khu vực Admin **Ngân sách & chi phí** theo giao diện nhận diện thương hiệu đã chốt.
- Admin nhập **Tổng ngân sách năm** và bấm **Áp dụng ngân sách**.
- Admin nhập **Đơn giá theo tháng** và bấm **Áp giá tháng**.
- Nếu tháng mới chưa có đơn giá, hệ thống tự kế thừa đơn giá gần nhất trước đó.
- Báo cáo tính tự động: số lít tháng, chi phí tháng, chi phí lũy kế, % ngân sách đã sử dụng và số tiền còn lại.
- Phần ngân sách/đơn giá/chi phí chỉ nằm trong khu vực Admin; form QR công nhân không thay đổi.
- Thêm **Bổ sung giao dịch** cho Admin khi CBCNV quên quét QR/quên nhập. Giao dịch được đánh dấu `Admin bổ sung` và lưu lý do + audit.
- Admin được **chỉnh sửa giao dịch** (thiết bị, CBCNV, thời gian thực tế, số lít, khu vực, ghi chú) nhưng bắt buộc nhập lý do; audit lưu dữ liệu trước/sau.
- Excel bổ sung cột đơn giá, chi phí, nguồn nhập QR/Admin bổ sung và lý do bổ sung.
- Giữ nguyên QR cố định trọn vòng đời thiết bị; không có chức năng rotate QR.
- Favicon/nhận diện thương hiệu và UX modal giữa màn hình tiếp tục được giữ nguyên.

## Cập nhật database hiện tại từ V1.0.5
**Không chạy lại `db/init.sql` nếu Neon đang có dữ liệu.**

Chạy **một lần** file:

`db/patch-v1.0.6.sql`

trong Neon SQL Editor. Patch idempotent, có thể chạy lại mà không xóa dữ liệu/QR hiện có.

Patch thêm:
- `annual_fuel_budgets`
- `monthly_fuel_prices`
- `fuel_transactions.entry_method`
- `fuel_transactions.created_by_admin_id`
- `fuel_transactions.manual_reason`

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
4. Chạy `db/patch-v1.0.6.sql` một lần trong Neon SQL Editor.
5. Vercel tự build/deploy.
6. Giữ nguyên `DATABASE_URL`, `SESSION_SECRET`, `APP_URL` hiện tại.

## Database mới hoàn toàn
Chạy `db/init.sql`, sau đó tạo Admin bằng `db/create-admin.sql`.

## QR
Mỗi thiết bị có một QR cố định. Sửa tên/vị trí/trạng thái không đổi token QR.

## V1.0.7
- Sửa lỗi runtime trang `/finance`: bộ chọn năm đã được tách thành Client Component, không còn truyền event handler từ Server Component.
- Không thay đổi schema/database so với V1.0.6. Nếu đã chạy `db/patch-v1.0.6.sql` thì không cần chạy lại SQL.
- Giữ nguyên dữ liệu Neon, QR cố định, ngân sách/đơn giá và toàn bộ nghiệp vụ hiện có.
