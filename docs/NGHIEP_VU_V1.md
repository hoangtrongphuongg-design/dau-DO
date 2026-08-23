# Nghiệp vụ V1 — DẦU XSC

## Luồng nhận dầu

`Bồn dầu Xưởng Clinker → XSC → sử dụng ngay cho đối tượng đã quét QR`

XSC không có tồn dầu trung gian trong V1.

## Quyền CBCNV

- CBCNV có `unit_id` là đơn vị biên chế gốc và không bị thay đổi khi sang hỗ trợ đơn vị khác.
- Xe/đối tượng sử dụng dầu có `owner_unit_id` là đơn vị chủ quản.
- Mặc định CBCNV chỉ ghi nhận được cho đối tượng thuộc đúng đơn vị của mình.
- Trường hợp CBCNV đơn vị khác sang hỗ trợ XSC, Admin tạo `unit_authorizations` gồm `valid_from` và `valid_to`.
- Hết thời gian thì quyền tự hết hiệu lực; lịch sử cũ được giữ nguyên.

## Điều chỉnh sai số liệu

Bản ghi gốc trong `fuel_transactions` không bị sửa/xóa trực tiếp.

Admin ghi thêm vào `fuel_transaction_adjustments`:

- `correct`: sửa số lít hiệu lực;
- `void`: hủy giao dịch về mặt báo cáo.

View `fuel_transactions_effective` trả ra số lít hiệu lực cuối cùng.

## Hướng mở rộng sau V1

Cấu trúc dữ liệu đã dùng tên trung tính (`units`, `fuel_consumers`, `fuel_transactions`) để sau này có thể mở rộng cho Xưởng Clinker/toàn Nhà máy, nhưng giao diện và phạm vi V1 hiện chỉ phục vụ XSC.

## QR thiết bị

- Mỗi xe/đối tượng được tạo đúng 01 `qr_token` khi tạo mới.
- QR dùng cố định theo thiết bị trong suốt vòng đời vận hành.
- Admin không có chức năng tạo lại/đổi QR trên giao diện.
- Việc sửa tên, vị trí hoặc trạng thái thiết bị không làm thay đổi `qr_token`.

## Bổ sung V1.0.6 – ngân sách, đơn giá, chi phí
- Chỉ Admin được xem/quản lý ngân sách và chi phí.
- Mỗi năm XSC có một tổng ngân sách dầu do Admin nhập và áp dụng.
- Mỗi tháng Admin có thể nhập đơn giá dầu; tháng không có giá mới kế thừa giá gần nhất trước đó.
- Chi phí tháng = số lít hiệu lực trong tháng × đơn giá hiệu lực của tháng.
- Chi phí lũy kế và % ngân sách đã dùng được tính tự động.
- Admin có thể bổ sung giao dịch quên quét QR; bắt buộc ghi thời điểm thực tế và lý do.
- Admin được chỉnh sửa giao dịch nhưng mọi cập nhật phải lưu audit trước/sau và lý do.
