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
