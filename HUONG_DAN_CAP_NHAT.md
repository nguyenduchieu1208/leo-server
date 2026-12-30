# Tra cứu, checklist và phiếu cấu kiện — cập nhật 30/12/2026

## Cách sử dụng

1. Chọn dự án và hạng mục. Nhập mã cấu kiện hoặc mã chi tiết vào ô tìm kiếm. Nếu có mã trùng hoàn toàn, hệ thống ưu tiên mã đó; nếu không, tìm theo phần nội dung đã nhập.
2. Khi tìm một chi tiết, chỉ chi tiết khớp hiện bên dưới cấu kiện chính. Bấm tên cấu kiện chính hoặc **Xem toàn bộ cấu kiện** để xem tất cả chi tiết. Bấm lại để quay về kết quả tìm kiếm.
3. **List thiếu · Mẫu A–AG** xuất các chi tiết còn thiếu trong hạng mục đang chọn, giữ hàng cấu kiện chính. Phạm vi nút này là hạng mục, không phải từ khóa tìm kiếm hay ngày đang lọc.
4. **In / Xuất cấu kiện** trên từng thẻ mở phiếu đầy đủ: cấu kiện chính, bản vẽ, số bộ, chi tiết, số thiết kế, đã nhận, còn thiếu, từng ngày nhận và ghi chú. Có thể xuất Excel hoặc chọn **In / Lưu PDF**.
5. **In các cấu kiện đang lọc** lấy tất cả cấu kiện phù hợp bộ lọc, kể cả các thẻ chưa cuộn tới. Mỗi phiếu chứa toàn bộ chi tiết của cấu kiện đó và bắt đầu ở trang mới. Bản in dùng A4 ngang.

## Quy tắc số liệu và mẫu

- Checklist giữ đúng thứ tự 33 tiêu đề A–AG của sheet `Bieu mau check tinh trang BTP` trong file mẫu người dùng. Mẫu gốc được lưu riêng tại `backend/templates/checklist-source.xlsx`.
- Dòng cấu kiện chính dùng để phân nhóm. Chỉ dòng chi tiết mang số lượng nhận/thiếu; không cộng lặp số lượng cấu kiện chính vào tổng chi tiết.
- AD/AE là số lượng/khối lượng đã nhận; AF/AG là số lượng/khối lượng còn thiếu. Khối lượng nhận = số lượng đã nhận × đơn trọng, đơn vị kg. Không cắt bớt số đã nhận khi nhận vượt thiết kế.
- Những trường gia công không có trong nguồn được để trống. Không suy ra khoan, lốc, sấn, vát mép… từ cột không liên quan.
- Lịch sử nhận giữ nguyên từng ngày từ nguồn. Khi tổng theo ngày khác số đã nhận, phiếu ghi **Cần đối chiếu**, không tự phân bổ lại số lượng hoặc gán ngày giả.
- File xuất là ảnh chụp số liệu tại thời điểm lập phiếu. Excel từ máy chủ có vùng in, lặp tiêu đề, khổ giấy và cố định đầu bảng. Bản online có cùng nội dung, và nút **In / Lưu PDF** là cách in nhanh với bố cục đã đặt sẵn.
- Các file Excel trong `Data/` và `03.QLDA/` không bị sửa.

## Chạy và phát hành

- Chạy như trước bằng `run_server.bat` hoặc `python run.py`. Tải lại trình duyệt sau khi khởi động lại máy chủ.
- `frontend/` và `online_247/` đã được đồng bộ giao diện mới. Bộ dữ liệu online đã được tạo lại đủ 16 dự án BTP.
- Khi cập nhật Excel nguồn, chạy `python tools/build_static_data.py` để tạo gói online mới. Việc tạo gói không tự phát hành lên website công khai.
- API `/api/export-excel` mặc định dùng checklist mới. Có thể truyền `assembly_id` để xuất đúng một cấu kiện; `mode=full` kèm lịch sử ngày nhận. `layout=legacy` giữ định dạng xuất cũ cho tích hợp đang sử dụng.

## Kiểm tra

```powershell
python -m pip install -r requirements-dev.txt
python -m unittest discover -s tests -v
node tests/search_reports.test.js
```

Đã kiểm tra tải Excel thực tế ở cả bản máy chủ và bản online, in 1 cấu kiện/1 trang, in 4 cấu kiện/4 trang, cùng tìm kiếm chi tiết đã đủ trong chế độ lọc thiếu. Đã đối chiếu 56.994 dòng chi tiết: mã, số lượng thiết kế, đã nhận, còn thiếu và lịch sử ngày nhận không đổi so với bản backup.

## Backup trước khi sửa

Đường dẫn: `D:\Tool\Server_Leo_Nguyen_backup_20261230_100245`.

Đã sao chép và đối chiếu SHA-256 của 187 file, cùng một bản riêng của mẫu người dùng. Backup gồm mã nguồn, dữ liệu, cache, cấu hình hiện có; không sao chép `.git`, `__pycache__` ở thư mục gốc và thư mục backup cũ. Lịch sử Git vẫn nằm nguyên trong dự án.

Để quay lại mã nguồn cũ, dừng máy chủ, lưu riêng các thay đổi phát sinh sau thời điểm backup, rồi sao chép các thư mục `backend`, `frontend`, `server`, `tools` và `online_247` từ backup về dự án. Chỉ khôi phục `Data/`, `03.QLDA/` hoặc `cache.db` nếu cần quay lại cả dữ liệu thời điểm backup. Khởi động lại máy chủ và tải lại trình duyệt.
