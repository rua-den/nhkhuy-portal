# Nạp clip Bangtan hàng loạt (owner-only)

Trang **Clip Bangtan** hiện có hai luồng:
- Nạp một clip: giữ nguyên chức năng thay clip có chủ đích của một chương.
- Nạp hàng loạt: chọn nhiều tệp MP4 tên `Bangtan-CH003-Full.mp4`, `Bangtan-CH004-<tên>.mp4` hoặc `CH005.mp4`. Tự sắp xếp CH001–CH212, bỏ qua chương đã có; không ghi đè. Không cần nén cả bộ thành ZIP.

Mỗi tệp vẫn giới hạn 80 MiB. Trang băm SHA-256 từng tệp rồi gửi từng phần tối đa 2 MiB để tránh giới hạn request dài. Ví dụ sau mất mạng, đóng tab, hết phiên đăng nhập, hoặc cập nhật ứng dụng: đăng nhập lại bằng tài khoản owner, mở trang Clip Bangtan, chọn lại **cùng các tệp**. Máy chủ trả về vị trí đã ghi và tiếp tục. Nút tạm dừng giữ nguyên phần đã ghi.

Lựa chọn **Bắt đầu lại phần nạp dở nếu đã chọn tệp khác** chỉ xóa dữ liệu nạp tạm của chương có SHA khác. Dọn riêng phần dở bằng nút trong phần mở rộng và xác nhận; không xóa clip đã có. Máy chủ giới hạn 4 chương chưa hoàn tất, mỗi chương tối đa 80 MiB. Dung lượng còn trống được đọc từ kho riêng; giữ 32 MiB dự phòng, kiểm tra lượng còn phải ghi trước mỗi phần. Nếu kho không đủ, cần mở rộng dung lượng bằng quy trình quản trị VPS hiện có; không xóa clip cũ.

API (cùng origin, phiên owner; POST/PUT/DELETE cần Origin và CSRF như trước):

- `GET /api/bangtan/clips`: danh sách chương đã hoàn tất.
- `GET /api/bangtan/clips/storage`: dung lượng khả dụng và giới hạn, chỉ owner.
- `POST /api/bangtan/clips/CH003/resume`: JSON `{size,sha256,restart:false}`; trả trạng thái `existing`, `partial` (offset, size, chunkSize) hoặc `complete`.
- `PUT /api/bangtan/clips/CH003/resume`: application/octet-stream, Content-Length, Upload-Offset, Upload-SHA256. Chỉ ghi sau khi nhận đủ một phần; sai offset hoặc danh tính trả 409, phải POST đồng bộ lại. Chỉ công bố tệp sau khi SHA-256 toàn bộ và cấu trúc MP4 (ftyp/moov/mdat) hợp lệ; không giải mã media riêng trên server. Liên kết cứng tạo độc quyền đích, không thay clip hiện có. Dữ liệu tạm có mode riêng, không nằm trong danh sách hoặc đường phát clip.
- `DELETE /api/bangtan/clips/CH003/resume`: hủy phần nạp dở, không ảnh hưởng clip hoàn chỉnh.

Không đổi cổng login, chính sách cookie, CSRF, Caddy, dữ liệu truyện, hay chế độ phát kế tiếp. Không đưa MP4 thật, token, manifest riêng, dữ liệu truyện/nhân vật hoặc thông tin production vào Git. Bản nâng cấp không tự nhận quyền truy cập: phải đăng nhập hợp lệ.

## Kiểm thử
```sh
npm run check
npm test
CHROMIUM_PATH=/path/to/chromium PLAYWRIGHT_MODULE=/path/to/playwright node scripts/smoke-bangtan-batch.cjs
```

Smoke dùng owner/SQLite tạm ở localhost, hai MP4 **sinh từ test pattern**, không đụng kho production. Nó kiểm tra pause sau đúng một phần, reload và tiếp tục, mất response sau server commit, SHA/tệp cũ không đổi, nhập lại bỏ qua, video metadata, bố cục mobile và lỗi trình duyệt. Các unit/HTTP test bao phủ 212 ID giả lập cùng 5 clip lịch sử, giới hạn, lỗi/chunk thiếu, SHA và bảo toàn auth. Kết quả này không phải bằng chứng nạp clip thật vào VPS.
