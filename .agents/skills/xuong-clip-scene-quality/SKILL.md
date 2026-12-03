---
name: xuong-clip-scene-quality
description: Dựng, kiểm thử và duyệt cảnh Canvas của Xưởng Clip 2D, gồm nhịp cảnh, staging, thoại tiếng Việt và xuất video phòng chiếu. Dùng khi thêm template, sửa animation, hoặc thay đổi luồng preview/export.
---

# Xưởng Clip 2D: duyệt chất lượng cảnh

1. Chốt một clip mẫu và viết mỗi cảnh một dòng: góc máy, nhân vật hoặc vật thể, hành động nhìn thấy, câu thoại. Đổi staging/chủ thể giữa các cảnh, không chỉ thay màu nền.
2. Chạy preview và export qua cùng hàm render Canvas. Tính chuyển động theo giây trong cảnh, không tích lũy bằng số lần callback. Giữ phần tĩnh tĩnh, dùng easing cho đổi hướng hoặc dừng, cho tay/chân chạm đúng đạo cụ hoặc mặt đất.
3. Duyệt clip thành phẩm ở tốc độ thật, tắt âm lần đầu. Xem cùng các ảnh vẫn của 5 cảnh; kiểm tra subtitle tiếng Việt, độ tương phản và crop 9:16. Khi so khung hình để dò chuyển động, so những mốc khác nhau trong một đoạn có chủ đích chuyển động, hoặc cùng mốc cảnh khi kiểm tra thay đổi cô lập; tránh so byte MP4.
4. Giữ prompt, JSON và video trên máy người dùng. Dùng kịch bản cũ làm kiểm thử ngược. Báo rõ codec nào đã thử và môi trường nào chưa thử.
5. Mỗi lần ship một lát cắt dùng được. Chưa thêm timeline đa track, sinh ảnh bằng API, giọng AI, hàng đợi dựng server hay viết lại app desktop ở mốc web MVP.
6. Gói cảnh JSON chỉ được tham chiếu act Canvas có sẵn; kiểm tra import sai, câu hỏi không khớp và biến thể ghép cảnh. Giữ ID shot ổn định khi chỉ sửa hình hoặc thoại.
