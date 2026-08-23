# DẦU XSC V1.0.5

Web theo dõi lượng dầu Xưởng Sửa chữa nhận trực tiếp từ bồn dầu Xưởng Clinker và sử dụng ngay cho xe/thiết bị/mục đích của XSC.

## Stack
Next.js 15 + TypeScript + Tailwind CSS v4 + Neon PostgreSQL + Vercel.

## Cập nhật V1.0.5
- Thêm favicon giọt dầu màu xanh nhận diện DẦU XSC trên tab trình duyệt.
- Admin có nút **+ Thêm thiết bị** ngay tại trang `Thiết bị & QR`.
- Thiết bị mới tự tạo **01 QR cố định duy nhất** khi được tạo.
- Bỏ hoàn toàn chức năng **Tạo QR mới / Đổi QR** khỏi giao diện và API.
- Admin có thể sửa tên/vị trí, tạm ngưng/kích hoạt thiết bị, xem QR, sao chép link và in QR.
- Cập nhật tên `Xe cẩu Grove RT760E - 55 tấn`.
- Cập nhật tên `Xe nâng vàng - Mỏ Tà Thiết`.
- Danh mục khởi tạo có thêm `Xe cẩu Mitsubishi 54V-0341` và `Xe cẩu Hino 93A-54383`.
- Các tác vụ quản trị vẫn dùng modal thông báo giữa màn hình.

## Cập nhật từ V1.0.4
Nếu Neon hiện tại đã có dữ liệu, **không chạy lại `db/init.sql`**. Code mới dùng trực tiếp database cũ.

Các thay đổi tên/2 xe mới mà anh đã chạy SQL thủ công vẫn được giữ nguyên. File `db/patch-v1.0.5.sql` chỉ là bản vá idempotent để dùng khi cần; chạy lại không thay đổi QR token hiện có.

## Biến môi trường Vercel
```env
DATABASE_URL=postgresql://...
SESSION_SECRET=chuoi-ngau-nhien-toi-thieu-32-ky-tu
APP_URL=https://dau-diesel.vercel.app
```
`APP_URL` có thể bỏ trống nếu muốn hệ thống tự nhận URL Vercel.

## Cập nhật GitHub/Vercel
1. Giải nén ZIP.
2. Ghi đè toàn bộ nội dung repository hiện tại bằng bộ này.
3. Commit + Push lên nhánh `main`.
4. Vercel tự build/deploy.
5. Không cần thay `DATABASE_URL` hoặc `SESSION_SECRET` đang hoạt động.

## Khởi tạo database mới (chỉ dùng cho project Neon trống)
Chạy `db/init.sql`, sau đó tạo Admin theo `db/create-admin.sql`.

## QR
QR là cố định theo thiết bị. Hệ thống không cung cấp chức năng đổi/rotate QR trong giao diện. Nếu có sự cố đặc biệt cần đổi token, xử lý thủ công ở backend/database sau khi xác minh.
