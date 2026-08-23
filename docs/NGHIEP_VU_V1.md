# Nghiệp vụ đã chốt — DẦU XSC

## 1. Phạm vi hiện tại

V1 phục vụ **Xưởng Sửa chữa (XSC)** theo dõi lượng dầu nhận từ bồn dầu **Xưởng Clinker**. Dầu nhận về được sử dụng ngay, không có tồn kho/tồn trung gian tại XSC.

Luồng chính:

`Bồn dầu Xưởng Clinker → XSC nhận → sử dụng ngay cho xe/thiết bị/mục đích`

Việc mở rộng cho Xưởng Clinker/toàn Nhà máy chỉ là định hướng tương lai. Cấu trúc dữ liệu dùng tên trung tính để có thể mở rộng sau này, nhưng không làm phức tạp V1.

## 2. CBCNV và quyền sử dụng

- CBCNV luôn giữ **đơn vị biên chế gốc** (XSC, XCL, XKT, PTH, PAM...).
- Xe/đối tượng có **đơn vị chủ quản**.
- CBCNV XSC mặc định được ghi nhận dầu cho đối tượng thuộc XSC.
- CBCNV đơn vị khác sang lái xe/châm dầu cho XSC phải được Admin cấp **quyền XSC tạm thời từ ngày/giờ đến ngày/giờ**.
- Hết thời gian quyền tự hết hiệu lực; lịch sử cũ giữ nguyên.
- Khi mở rộng toàn Nhà máy, nguyên tắc vẫn là CBCNV thuộc đơn vị nào mặc định châm dầu cho xe/thiết bị đơn vị đó; hỗ trợ chéo dùng quyền tạm thời, không đổi biên chế gốc.

## 3. Xác thực người nhận dầu

Luồng quét QR trên điện thoại:

`Quét QR → nhập SDB → tự hiện họ tên → PIN 4 số → nhập số lít → xác nhận`

- PIN lưu dạng hash, không lưu PIN rõ.
- Giao diện QR tối ưu mobile-first cho công nhân thao tác nhanh.
- Người quét QR không thấy ngân sách, đơn giá hoặc chi phí.

## 4. QR và thiết bị

- Mỗi xe/đối tượng được tạo **đúng 1 QR cố định** khi tạo mới.
- QR dùng xuyên suốt vòng đời thiết bị; sửa tên/vị trí/trạng thái không đổi token.
- Không có nút tạo lại/đổi QR trên giao diện Admin.
- Admin có thể thêm thiết bị mới, sửa tên/vị trí/trạng thái, xem/in/sao chép QR.

Các đối tượng hiện tại của XSC:
- Xe cẩu Grove RT760E - 55 tấn
- Ford 51D-68340
- Xe nâng xanh
- Xe nâng vàng - Nhà máy
- Xe nâng vàng - Mỏ Tà Thiết
- Xe cẩu Mitsubishi 54V-0341
- Xe cẩu Hino 93A-54383
- Dầu chạy máy phát điện
- Dầu vệ sinh - tẩy rửa thiết bị

Dầu vệ sinh - tẩy rửa bắt buộc chọn khu vực. Với dữ liệu lịch sử không ghi khu vực, quy ước đã chốt là **Workshop**.

## 5. Thông báo thao tác

Tất cả tác vụ quan trọng (thành công hoặc lỗi) dùng **modal/dialog giữa màn hình**, nền sau mờ nhẹ; không chỉ dùng toast góc màn hình.

Áp dụng cho: xác nhận lãnh dầu, thêm/sửa CBCNV, cấp/thu hồi quyền, thêm/sửa thiết bị, thao tác QR, bổ sung/chỉnh sửa/hủy giao dịch, áp ngân sách, áp giá, xuất/ghi nhận thao tác quản trị.

## 6. Giao dịch và xử lý sai sót

Ba nguồn hiển thị:
- **Quét QR**: giao dịch do CBCNV tự quét QR.
- **Lịch sử**: dữ liệu import lịch sử, nhận diện bằng `manual_reason = Cập nhật lịch sử bởi admin`.
- **Admin bổ sung**: Admin nhập giao dịch bị quên/thiếu sau khi vận hành.

Admin có quyền bổ sung giao dịch thủ công; bắt buộc có thiết bị, CBCNV, số lít, thời điểm thực tế, lý do và audit.

Admin được **chỉnh sửa trực tiếp dữ liệu giao dịch** khi nhập sai, nhưng bắt buộc lưu audit đầy đủ: trước/sau, trường thay đổi, lý do, Admin, thời điểm. Báo cáo dùng dữ liệu hiệu lực sau cập nhật. Hủy giao dịch không xóa dấu vết lịch sử.

## 7. Trang Giao dịch

Bố cục đã chốt:

`Bộ lọc → 3 KPI → 1 biểu đồ → bảng chi tiết`

KPI:
- Tổng giao dịch theo bộ lọc.
- Tổng số lít hiệu lực theo bộ lọc.
- Đối tượng sử dụng nhiều nhất.

Chỉ dùng 1 biểu đồ để tránh rối:
- cùng 1 tháng → theo ngày;
- qua từ 2 tháng trở lên → theo tháng;
- đầu năm đến hiện tại / cả năm → theo tháng.

Mobile: biểu đồ theo ngày có thể kéo ngang; chạm/rê cột hiển thị ngày/tháng, tổng lít và số giao dịch.

## 8. Ngân sách, đơn giá và chi phí

Chỉ Admin được xem/quản lý.

- Mỗi năm XSC có **Tổng ngân sách năm** do Admin nhập và bấm Áp dụng.
- Mỗi tháng Admin có ô **Áp giá tháng**.
- Đơn giá cho phép thập phân theo định dạng Việt Nam, ví dụ `23.123,93 đ/L`; database lưu giá trị số `23123.93`.
- Nếu tháng mới không có giá mới, hệ thống kế thừa đơn giá gần nhất trước đó.
- Chi phí tháng = số lít hiệu lực × đơn giá hiệu lực của tháng phát sinh.
- Chi phí lũy kế, ngân sách còn lại và % ngân sách đã sử dụng được tính tự động.
- Thay đổi ngân sách/đơn giá đều lưu audit.
- Trang Ngân sách & chi phí giữ nguyên nội dung/bố cục hiện tại, gồm KPI tổng ngân sách, đã sử dụng, còn lại và tổng lít lũy kế.

## 9. Nội dung các trang Admin

- **Tổng quan**: giữ nguyên nội dung hiện tại.
- **Giao dịch**: bổ sung 3 KPI + 1 biểu đồ động như mục 7.
- **Thiết bị & QR**: giữ nguyên.
- **CBCNV**: giữ nguyên.
- **Phân quyền XSC**: giữ nguyên.
- **Ngân sách & chi phí**: giữ nguyên, chỉ cập nhật nhập đơn giá thập phân.
- **Báo cáo/Excel**: giữ nguyên chức năng xuất dữ liệu.

## 10. Dữ liệu lịch sử 2025–2026

Các quy ước đã chốt cho bộ import lịch sử:
- `Xe cẩu nhỏ` → Xe cẩu Mitsubishi 54V-0341.
- `Xe thùng Hino` → Xe cẩu Hino 93A-54383.
- 24/11/2025 – Xe nâng vàng NM – 40 L → Phạm Hùng Đức.
- 30/12/2025 – Xe nâng vàng Mỏ – 200 L → Nguyễn Ngọc Trung.
- 01/09/2025 – Ford – 60 L vẫn tính tháng 09/2025, không chuyển về tháng 08.
- Các lần lãnh riêng cùng ngày vẫn là giao dịch độc lập.
- Dòng Ford 10/09/2025 – 0 L chỉ ghi ODO, không import thành giao dịch dầu.
- Dầu vệ sinh lịch sử không ghi khu vực → Workshop.
- Ghi chú import: **Cập nhật lịch sử bởi admin**.

## 11. Bảo mật và dữ liệu

- Admin dùng session HttpOnly/Secure/SameSite; session secret nằm ở biến môi trường Vercel.
- API Admin kiểm tra quyền server-side.
- Rate limit login/PIN.
- SQL parameterized.
- Không trả PIN hash/password hash ra client.
- QR token ngẫu nhiên đủ dài.
- Chống submit trùng giao dịch bằng request_id/idempotency.
- Excel phòng vệ Formula Injection ở cột text.
- Không lưu mật khẩu, PIN, SESSION_SECRET hoặc DATABASE_URL trong audit/log.
- Nên backup Neon trước migration/import lớn; Production và Preview phải dùng đúng database được chỉ định.
