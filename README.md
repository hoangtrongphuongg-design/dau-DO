# DẦU XSC — V1

Web theo dõi lượng dầu Xưởng Sửa chữa (XSC) nhận từ bồn dầu Xưởng Clinker và sử dụng ngay cho xe/thiết bị/mục đích của XSC.

## Phạm vi V1 đã chốt

- Không quản lý tồn dầu tại XSC.
- Mỗi giao dịch QR đồng thời là: Xưởng Clinker cấp → XSC nhận → sử dụng ngay.
- 7 đối tượng V1:
  1. Xe cẩu Grove 55 tấn
  2. Ford 51D-68340
  3. Xe nâng xanh
  4. Xe nâng vàng - Nhà máy
  5. Xe nâng Mỏ
  6. Dầu chạy máy phát điện
  7. Dầu vệ sinh - tẩy rửa thiết bị
- Dầu vệ sinh - tẩy rửa bắt buộc chọn khu vực; nếu chọn `Khác` thì bắt buộc nhập nội dung công việc.
- Không có trường giờ máy.
- Người nhận dầu: quét QR → nhập SDB → hệ thống hiện tên → nhập PIN 4 số → nhập số lít → xác nhận.
- CBCNV thuộc XSC mặc định được ghi nhận cho đối tượng XSC.
- CBCNV đơn vị khác vẫn giữ đơn vị biên chế gốc và chỉ được ghi nhận cho XSC khi Admin cấp quyền tạm thời còn hiệu lực.
- Không sửa/xóa trực tiếp giao dịch. Admin tạo bản điều chỉnh hoặc hủy, có audit log.
- QR dùng token ngẫu nhiên; Admin có thể thu hồi/tạo token mới.

## Dữ liệu CBCNV đã nạp sẵn

Bộ seed được tạo từ file Excel người dùng cung cấp:

- Tổng: 166 CBCNV
- XSC: 155
- Ngoài XSC: 11
- Mã đơn vị được giữ nguyên đúng file: XSC, PTH, PAM, XKT, XNL, XCL...
- SDB luôn giữ dạng chuỗi 5 số, không mất số 0 đầu.
- PIN không lưu dạng rõ trong source; file seed chỉ chứa bcrypt hash.

## Stack

- Next.js App Router
- TypeScript
- Tailwind CSS v4
- shadcn/ui theo kiểu source components
- Neon PostgreSQL
- Vercel
- ExcelJS để xuất `.xlsx`

## 1. Cài package

```bash
npm install
```

## 2. Tạo Neon PostgreSQL

Tạo project/database Neon, lấy `DATABASE_URL`.

Tạo `.env.local` từ `.env.example`:

```env
DATABASE_URL="postgresql://..."
SESSION_SECRET="chuoi-ngau-nhien-it-nhat-32-ky-tu"
APP_URL="http://localhost:3000"
BOOTSTRAP_ADMIN_USERNAME="admin"
BOOTSTRAP_ADMIN_PASSWORD="<mật khẩu Admin đã chốt>"
```

Không commit `.env.local` lên GitHub.

## 3. Khởi tạo database + dữ liệu

```bash
npm run db:setup
```

Lệnh này:

- tạo schema;
- nạp danh mục đơn vị;
- nạp 166 CBCNV;
- tạo nguồn `Bồn dầu Xưởng Clinker`;
- tạo 7 đối tượng sử dụng dầu XSC;
- tạo/cập nhật tài khoản Admin từ biến môi trường.

Sau khi Admin đã được bootstrap thành công, nên xóa `BOOTSTRAP_ADMIN_PASSWORD` khỏi Vercel Environment Variables. Chạy lại `db:setup` sau này sẽ không tự ghi đè PIN CBCNV đã đổi trong web.

## 4. Chạy local

```bash
npm run dev
```

- Admin: `http://localhost:3000/login`
- QR: Admin vào `Thiết bị & QR` để mở/in từng QR.

## 5. Deploy Vercel

1. Push source lên GitHub.
2. Import repository vào Vercel.
3. Khai báo `DATABASE_URL`, `SESSION_SECRET`, `APP_URL`.
4. `APP_URL` phải là URL production thực tế, ví dụ `https://dau-xsc.vercel.app`.
5. Chạy `npm run db:setup` một lần với biến bootstrap Admin.
6. Sau khi kiểm tra đăng nhập thành công, xóa `BOOTSTRAP_ADMIN_PASSWORD` khỏi môi trường production.

## Bảo mật đã có trong V1

- Mật khẩu Admin: bcrypt hash.
- PIN CBCNV: bcrypt hash.
- Session Admin: cookie HttpOnly, SameSite=Lax, ký bằng `SESSION_SECRET`.
- Rate limit đăng nhập Admin và PIN bằng bảng PostgreSQL, phù hợp môi trường nhiều Vercel instance.
- QR token ngẫu nhiên, có chức năng rotate.
- Kiểm tra quyền được thực hiện server-side khi ghi nhận giao dịch.
- Giao dịch dùng `request_id` unique để giảm nguy cơ ghi trùng do bấm lại/gửi lại request.
- Mọi điều chỉnh giao dịch và thay đổi quyền quan trọng có audit log.

## Lưu ý trước khi chạy production

- Không đưa mật khẩu Admin/PIN dạng rõ vào GitHub.
- Nên đổi `SESSION_SECRET` thành chuỗi ngẫu nhiên mạnh.
- Sau khi in QR production, nếu đổi domain `APP_URL` thì cần in lại QR vì nội dung URL thay đổi.
- Thời gian nghiệp vụ được xử lý theo múi giờ Việt Nam `Asia/Ho_Chi_Minh`.
