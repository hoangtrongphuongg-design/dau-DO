# DẦU XSC — V1

Web theo dõi lượng dầu Xưởng Sửa chữa (XSC) nhận trực tiếp từ bồn dầu Xưởng Clinker và sử dụng ngay cho xe/thiết bị/mục đích của XSC.

## Nghiệp vụ V1

- Không quản lý tồn dầu tại XSC.
- Mỗi giao dịch QR = Xưởng Clinker cấp → XSC nhận → sử dụng ngay.
- 7 đối tượng:
  1. Xe cẩu Grove 55 tấn
  2. Ford 51D-68340
  3. Xe nâng xanh
  4. Xe nâng vàng - Nhà máy
  5. Xe nâng Mỏ
  6. Dầu chạy máy phát điện
  7. Dầu vệ sinh - tẩy rửa thiết bị
- Dầu vệ sinh - tẩy rửa: bắt buộc chọn khu vực; chọn `Khác` thì bắt buộc nhập nội dung công việc.
- Không có giờ máy.
- Người nhận dầu: quét QR → SDB → hiện họ tên → PIN 4 số → số lít → xác nhận.
- CBCNV XSC mặc định được ghi nhận cho đối tượng XSC.
- CBCNV đơn vị khác giữ nguyên đơn vị gốc; chỉ được ghi nhận cho XSC khi Admin cấp quyền hỗ trợ theo thời gian.
- Giao dịch sai không sửa/xóa trực tiếp: Admin tạo điều chỉnh/hủy và hệ thống giữ audit log.
- QR dùng token ngẫu nhiên, có thể rotate khi cần.

## Dữ liệu khởi tạo

- 166 CBCNV từ file Excel đã cung cấp.
- 155 XSC + 11 CBCNV đơn vị khác.
- Mã đơn vị giữ nguyên: XSC, PTH, PAM, XKT, XNL, XCL...
- SDB lưu dạng text 5 số, giữ số 0 đầu.
- PIN chỉ lưu bcrypt hash trong source/database.

## Stack

- Next.js App Router + TypeScript
- Tailwind CSS v4 + shadcn/ui kiểu source component
- Neon PostgreSQL
- Vercel
- ExcelJS

# Cách deploy nhanh: GitHub → Vercel → Neon

## Bước 1 — Đưa code lên GitHub

Giải nén ZIP, tạo repository GitHub và upload toàn bộ nội dung thư mục này vào root repository.

Không upload `.env.local` hoặc mật khẩu dạng rõ.

## Bước 2 — Khởi tạo database Neon

Project Neon đã có sẵn thì mở **Neon SQL Editor** và chạy theo thứ tự:

1. Chạy toàn bộ file `db/init.sql`.
2. Mở `db/create-admin.sql`, thay `CHANGE_ME` bằng mật khẩu Admin đã chốt rồi Run.

`db/init.sql` có thể chạy lại an toàn: không rotate QR đang có và không ghi đè PIN CBCNV đã thay đổi trên web.

## Bước 3 — Import GitHub repository vào Vercel

Trong Vercel:

1. Add New Project → Import Git Repository.
2. Framework Preset: Next.js (Vercel tự nhận).
3. Build Command: giữ mặc định `next build` / `npm run build`.
4. Output Directory: để mặc định.

Không cần `vercel.json`.

## Bước 4 — Link Neon với Vercel

Có 2 cách, dùng một trong hai:

### Cách A — Link Neon project vào Vercel

Nếu Vercel/Neon integration đã kết nối project, kiểm tra Environment Variables có `DATABASE_URL`.

### Cách B — Nhập thủ công

Copy connection string từ Neon và thêm vào Vercel:

```env
DATABASE_URL=postgresql://...
```

## Bước 5 — Thêm biến môi trường Vercel

Bắt buộc:

```env
DATABASE_URL=postgresql://...
SESSION_SECRET=<chuỗi ngẫu nhiên tối thiểu 32 ký tự>
```

Khuyến nghị:

```env
APP_URL=https://ten-du-an.vercel.app
```

Nếu chưa khai báo `APP_URL`, code sẽ tự dùng URL production của Vercel khi có. Tuy nhiên trước khi in QR chính thức nên đặt `APP_URL` cố định bằng domain production.

Sau khi thêm/sửa Environment Variables, Redeploy.

## Bước 6 — Kiểm tra

- `/login`: đăng nhập Admin.
- `/dashboard`: dashboard XSC.
- `/consumers`: mở/in QR từng đối tượng.
- Quét thử QR bằng điện thoại và ghi 1 giao dịch test.
- Kiểm tra `/transactions` và xuất Excel.

# Chạy local (không bắt buộc)

```bash
npm install
cp .env.example .env.local
npm run dev
```

Nếu muốn dùng script thay vì Neon SQL Editor:

```bash
npm run db:setup
```

Khi dùng `db:setup`, cần tạm khai báo `BOOTSTRAP_ADMIN_PASSWORD` trong môi trường. Sau khi tạo Admin thì xóa biến này.

## Environment mẫu

Xem `.env.example`.

## Bảo mật V1

- Admin password: bcrypt hash.
- PIN CBCNV: bcrypt hash.
- Admin session: HttpOnly + SameSite=Lax + JWT ký bằng `SESSION_SECRET`.
- Rate limit đăng nhập Admin, lookup CBCNV và PIN.
- Kiểm tra quyền server-side trước khi lưu giao dịch.
- QR token ngẫu nhiên, có rotate.
- `request_id` unique chống ghi trùng do bấm lại/gửi lại request.
- Điều chỉnh giao dịch và thay đổi quyền có audit log.

## Lưu ý

- Không commit `.env.local`.
- Không đưa mật khẩu Admin/PIN dạng rõ lên GitHub.
- Sau khi đã in QR production, tránh đổi domain. Nếu đổi domain thì in lại QR.
- Múi giờ nghiệp vụ: `Asia/Ho_Chi_Minh`.

## V1.0.2 – cập nhật Next.js cho Vercel

- Next.js được khai báo theo major `15` để npm/Vercel tự lấy bản vá 15.x mới nhất, tránh phiên bản 15.5.2 đã bị Vercel cảnh báo bảo mật.
- `eslint-config-next` đồng bộ major `15`.
- Không kèm `package-lock.json`, vì vậy deployment mới sẽ resolve bản vá 15.x hiện hành trong cùng major, không nhảy lên Next.js 16.

## V1.0.3 – sửa luồng đăng nhập Admin và rà soát triển khai

- Admin login xác thực mật khẩu bằng `pgcrypto crypt()` ngay trong Neon, thống nhất với `db/create-admin.sql`.
- Cookie Admin được gắn trực tiếp trên `NextResponse` của API login/logout.
- Lỗi đăng nhập ngoài dự kiến luôn trả JSON rõ ràng và ghi chi tiết vào Vercel Logs.
- Audit login/logout không còn làm hỏng phiên đăng nhập nếu ghi audit tạm thời lỗi.
- Thêm `/api/health` để kiểm tra kết nối Neon và trạng thái `SESSION_SECRET` mà không lộ giá trị bí mật.
- `npm run db:setup` tạo Admin bằng cùng cơ chế `pgcrypto` với Neon SQL Editor.
- Bổ sung đủ danh mục 12 mã đơn vị/phòng/xưởng chính thức của Nhà máy.
- Với database đã khởi tạo từ V1.0.2, có thể chạy `db/patch-v1.0.3.sql`; patch không thay PIN, QR, giao dịch hoặc mật khẩu Admin.
