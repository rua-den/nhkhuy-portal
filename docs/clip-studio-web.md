# Xưởng Clip 2D trên NHKHUY Portal

Đăng nhập ở `/login.html` → Home → **Xưởng Clip 2D** (`/clip-studio/`). Home cũng có TT Request, Video Embed và Admin Console. Registry dịch vụ hiện tại vẫn ở dưới. Bản clip dùng đúng phiên owner của portal.

## MVP
- Chọn **Server sập lúc nửa đêm** hoặc nhập prompt. Kịch bản kiểu mẫu gồm 5 cảnh, 15–40 giây; có thể khai báo `Tiêu đề:`, `Mở đầu:`, `Thoại 1:` ... `Thoại 5:` và `Câu kết:`.
- Mở **Chỉnh trước khi xuất** để sửa thoại/nội dung, preview, tua, lưu hoặc mở lại JSON của MVP. Các bối cảnh đi phượt cũ vẫn dùng được. Cảnh ca trực: phòng đêm, điện thoại rung, hai người nhìn dashboard, bàn phím, màn hình xanh.
- Dựng 720×1280 trong tab hiện tại bằng Canvas + MediaRecorder; ưu tiên MP4 nếu trình duyệt hỗ trợ cấu hình tương ứng, nếu không dùng WebM. Giữ tab ở phía trước trong lúc xuất; mất khoảng bằng thời lượng clip, tốc độ thực tế phụ thuộc máy. Lời thoại là chữ, không phải giọng AI. Video thường có nhạc nền; nếu trình duyệt không đọc được nhạc vẫn có thể xuất video câm và báo rõ.
- VPS chỉ phục vụ HTML và tài nguyên tĩnh sau đăng nhập. Prompt, kịch bản và video không upload. Không thêm API dựng clip, dịch vụ con, FFmpeg, thư viện npm runtime, cấu hình proxy hay migration. Font con Noto và giấy phép ở `public/clip-studio/fonts/`; nhạc là bản nén của nhạc nền Xưởng Clip MVP.

## Kiểm thử trên máy dev
Chạy `npm run check && npm test`. Để bấm luồng thật, dùng Node 22 theo `package.json` và một DB riêng:

```bash
export HOST=127.0.0.1 PORT=4189 PORTAL_COOKIE_SECURE=false
export PORTAL_DATA_DIR="$(mktemp -d)"
npm run admin:bootstrap -- owner
npm start
```

Để chạy smoke tự động, nhập mật khẩu chỉ dành cho fixture local là `clip-studio-smoke-test-only` ở bước bootstrap trên. Trong terminal khác, cài Playwright vào thư mục tạm (không đổi dependency của portal):

```bash
BROWSER_DEPS="$(mktemp -d)"
npm install --prefix "$BROWSER_DEPS" playwright
"$BROWSER_DEPS/node_modules/.bin/playwright" install chromium
PLAYWRIGHT_MODULE="$BROWSER_DEPS/node_modules/playwright" node scripts/smoke-clip-studio.cjs
```

Script kiểm tra login → Home → Clip Studio, nhãn app, bố cục mobile, 5 khung khác nhau, lưu/mở JSON, hủy xuất và tải một video 15 giây thật. Kết quả mặc định ở `/tmp/clip-studio-smoke`. Có thể dùng `CHROMIUM_PATH` trỏ tới Chrome/Chromium đã cài.

## Sau khi chủ repo duyệt triển khai
Workflow CD của portal chỉ kích hoạt deploy từ `main` khi cờ production hiện hành bật. Không cần thay Caddy hay thêm tiến trình riêng. Kiểm tra `/api/health`, đăng nhập bằng tài khoản owner, xác nhận Home → Clip Studio, rồi xuất clip mẫu 15 giây. Browser smoke tự động ở trên chỉ nhắm localhost với DB test, không dùng credential production.

## Gói cảnh JSON (v1)
- Thử prompt: `Hai bạn tên Rùa và Nhi cùng bay lên cung trăng, cùng thấy chị Hằng chú thỏ, 25 giây`. Gói **Cung Trăng** có cảnh sân bay, bay qua mây, đáp xuống, gặp chị Hằng và chú thỏ, nhìn Trái Đất. Prompt `Chú thỏ dẫn Rùa đi ngắm Trái Đất` chọn một cách ráp khác từ cùng bộ hình.
- Nếu Xưởng không khớp được chủ đề với một gói hoặc mẫu, không thay bằng clip đèo núi. Luồng ghép vẫn dò cụm từ và chỉ dùng hình/động tác đã có, không sinh hình hoặc hiểu mọi chi tiết tự do trong prompt.
- Vào **Gói cảnh JSON → Tải gói mẫu** để xem định dạng. Bản sao tùy chỉnh cần `kind: "clip-scene-pack"`, `version: 1`, `id` riêng, `title`, màu `accent` hex, `keywords` và 1–4 `stories`. Mỗi story có 5 shot với ID riêng và `act` thuộc danh sách Canvas hỗ trợ, 5 câu thoại và dòng mở/kết. Story đầu không có `match`; các story sau dùng `match` để chọn biến thể. Không nhúng mã, URL asset hay fetch ngoài qua JSON. Muốn có loại hình động tác mới thì thêm act đã review vào renderer.
- Nạp gói tại **Gói cảnh JSON → Nạp gói cảnh**, tối đa 7 gói tùy chỉnh, 24 KB mỗi tệp. Gói được giữ trong trình duyệt đang dùng, không đồng bộ và không gửi lên VPS; có thể gỡ tại đây. JSON của kịch bản chứa luôn snapshot gói đang dùng để vẫn mở được trên máy khác. JSON cũ giữ nguyên tương thích.
- Dùng `CLIP_SMOKE_MOON=1` với lệnh smoke ở trên để thử prompt thật, cảnh báo khi không khớp, nạp/gỡ gói, lưu/mở kịch bản và xuất clip Cung Trăng.

## Lồng tiếng và kiểu cel cổ điển
- Mở **Lồng tiếng Việt** để thu mic từng câu hoặc nạp WAV/MP3/M4A. Có thể nạp một lần các tệp mang tên `01.wav` tới `05.wav` (định dạng khác dùng cùng số). Mic chỉ được bật sau khi bấm Thu, riêng trang Xưởng, trên HTTPS hoặc localhost. File và mic được giải mã và trộn trong tab, không upload. Âm thanh gắn trong phiên này, không nằm trong JSON kịch bản. Sửa thoại thì nạp/thu lại câu đã sửa; âm quá dài sẽ được báo thay vì cắt giữa câu.
- Với prompt mẫu **Cung Trăng**, bấm **Nạp thoại mẫu Cung Trăng** để thử 5 câu tiếng Việt đã tạo sẵn. Đổi **Phong cách hình ảnh → Hoạt hình cel cổ điển** để có nét viền dày, đạo cụ cỡ lớn, phản ứng phóng đại và squash/stretch. Preset này hiện áp dụng cho các act Cung Trăng (kể cả biến thể dùng cùng act). Nhân vật, hình và tiếng thoại đều là nội dung riêng, không lấy từ video tham chiếu.
- Tạo giọng tự động cho kịch bản khác: lưu JSON, cài [Piper](https://github.com/OHF-Voice/piper1-gpl/blob/main/docs/API_PYTHON.md) **trên máy làm clip**, tải model một lần, rồi chạy script. Ví dụ lệnh PowerShell dùng Python có sẵn:

```powershell
py -m pip install piper-tts==1.4.2
py -m piper.download_voices vi_VN-vais1000-medium
py scripts/clip-tts.py kich-ban-clip.json --voice-a vi_VN-vais1000-medium.onnx --out thoai
```

Script đọc model cục bộ, không gọi API. Có thể thêm `--voice-b` với đường dẫn model thứ hai cho nhân vật còn lại. Sau đó nạp cả 5 WAV vào Xưởng. Nếu thoại dài hơn ô thời gian, kéo dài clip hoặc sửa thoại ngắn hơn trước khi tạo lại.
- Dùng `CLIP_SMOKE_VOICE=1` để smoke phần chọn cel, mở lại style từ JSON, nạp file thoại và xuất clip có 5 câu mẫu.

## Anime mực tương phản
Dùng gói Cung Trăng rồi chọn **Phong cách hình ảnh → Anime mực tương phản**, hoặc thêm dòng `Phong cách: Anime mực` vào prompt. Preset dùng nhân vật và hình vẽ riêng: đường nét góc cạnh, mảng bóng xanh chàm, viền sáng cyan/tím, cận mặt và lớp nét chuyển động. Ảnh tham chiếu không được nhúng hoặc tải lên VPS. Kiểu này dùng lại cảnh và thoại của gói, không đổi kịch bản, không phải model sinh hình từ prompt. Bản MVP chưa vẽ nhân vật hay hành động chỉ vì chúng xuất hiện trong prompt. Với nội dung mới, trước hết cần gói cảnh hoặc khung hình mới; có thể thử tạo khung đó bằng model trên máy làm clip ở một luồng riêng. Dùng `CLIP_SMOKE_ANIME=1` để thử prompt, đổi kiểu, lưu/mở lại JSON rồi xuất 5 câu thoại.

## Khít & Khỉ / Album ảnh thể thao
Chọn **Khít & Khỉ · Cầu cuối** ở nhóm prompt mẫu, hoặc nhập `Hai bạn tên Khít và Khỉ chơi cầu lông. Cầu cuối, Khỉ bỏ điểm để đỡ Khít khỏi ngã vào ghế. 25 giây.` Xưởng chọn gói **Cầu cuối**: mở ngay lúc suýt ngã, tua về điểm 20–20, trượt chân, cứu bạn, rồi mới chốt điểm. Nhịp cắt và ghi chú album được dựng từ sáu khung ảnh nguyên bản, với chuyển động camera nhẹ, tiếng vợt và tiếng giày. Không phải nhân vật chuyển động toàn thân hay video sinh từ prompt tự do. Bấm **Lồng tiếng Việt → Nạp thoại mẫu Cầu cuối** để nghe năm câu; có thể thu hoặc nạp tiếng khác. Ảnh đính kèm dùng làm hướng tham chiếu, không được đóng vào repo. Ảnh dựng thử, thoại và hiệu ứng được phát/xuất trong trình duyệt không cần model trên VPS.

## Thử gen cảnh mới ngoài VPS
Xem [Xưởng Clip · Gen local](../tools/xuong-clip-local/BAT-DAU.md). Công cụ thử riêng viết storyboard với Ollama và nối ComfyUI trên localhost để tạo ảnh từng cảnh, rồi xuất MP4. Portal và deploy không phụ thuộc các model đó. Tab **Gen Local** có bộ cài source cho Windows, tải prompt.txt, nhập `mo-trong-xuong.xuong.json` từ công cụ local, sửa chữ và xuất trong trình duyệt. Không dùng kết nối cloud → localhost hay lưu dự án trên server. Khi sửa script/hướng dẫn Gen Local, chạy `python3 scripts/build-gen-local-download.py` để cập nhật ZIP. Có thể test tab bằng `GEN_LOCAL_SAMPLE=/path/to/mo-trong-xuong.xuong.json node scripts/smoke-gen-local.cjs` trên cổng fixture 4189.
