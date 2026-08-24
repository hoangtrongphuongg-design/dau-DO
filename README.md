# DẦU XSC V1.0.10

Web theo dõi lượng dầu Xưởng Sửa chữa (XSC) nhận trực tiếp từ bồn dầu Xưởng Clinker và sử dụng ngay cho xe/thiết bị/mục đích của XSC.

## Stack
Next.js 15 + TypeScript + Tailwind CSS v4 + Neon PostgreSQL + Vercel.

## Cập nhật V1.0.10
- Giữ nguyên nội dung/bố cục các trang **Tổng quan, Thiết bị & QR, CBCNV, Phân quyền XSC, Ngân sách & chi phí, Báo cáo/Excel** như bản đã chốt.
- Trang **Giao dịch** được bổ sung báo cáo nhanh theo đúng bố cục: **Bộ lọc → 3 KPI → 1 biểu đồ → bảng chi tiết**.
- 3 KPI gồm: **Tổng giao dịch**, **Tổng số lít hiệu lực**, **Đối tượng sử dụng nhiều nhất** trong đúng khoảng lọc.
- Chỉ dùng **1 biểu đồ** để tránh rối thông tin:
  - lọc trong cùng một tháng → tổng hợp theo **ngày**;
  - lọc qua từ 2 tháng trở lên / đầu năm đến hiện tại / cả năm → tổng hợp theo **tháng**;
  - trên mobile biểu đồ cho kéo ngang, chạm/rê cột để xem số lít và số giao dịch.
- Bảng Giao dịch phân biệt nguồn nhập: **Quét QR / Lịch sử / Admin bổ sung**. Dữ liệu import lịch sử được nhận diện qua `manual_reason = Cập nhật lịch sử bởi admin`.
- Ô **Áp giá tháng** cho phép đơn giá có số thập phân theo định dạng Việt Nam, ví dụ `23.123,93 đ/L`; backend lưu `23123.93` và tính chi phí theo đúng phần thập phân.
- Hiển thị đơn giá/chi phí và Excel giữ tối đa 2 chữ số thập phân, không làm tròn đơn giá về số nguyên.
- Không thay đổi schema database trong V1.0.10.

## Database
Nếu database hiện tại đã chạy `db/patch-v1.0.8.sql` và `/api/health` trả `schema: ready` thì **V1.0.10 không cần chạy thêm SQL patch**.

Không chạy lại `db/init.sql` trên database đang có dữ liệu.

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
5. Không cần SQL patch mới cho V1.0.10.
6. Kiểm tra `/api/health`, `/dashboard`, `/transactions`, `/finance`, `/reports`.

## QR
Mỗi thiết bị có một QR cố định. Sửa tên/vị trí/trạng thái không đổi token QR; giao diện Admin không có chức năng tạo lại QR.

## Dữ liệu lịch sử
Bộ import lịch sử 2025–2026 là gói riêng. Khi nạp, giao dịch lịch sử dùng `entry_method = admin_manual`, `manual_reason = Cập nhật lịch sử bởi admin`; giao diện V1.0.10 sẽ hiển thị nguồn là **Lịch sử** thay vì **Admin bổ sung**.


## V1.0.10
- Trang Ngân sách & chi phí: thay biểu đồ đường chi phí lũy kế bằng biểu đồ cột chi phí phát sinh từng tháng trong năm đang chọn.
- Tooltip của mỗi cột hiển thị tháng, chi phí, số lít và đơn giá hiệu lực.
- Không thay đổi schema database; không cần chạy SQL patch.
