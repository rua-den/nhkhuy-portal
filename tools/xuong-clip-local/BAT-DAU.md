# Xưởng Clip · Thử gen trên máy Windows

Đây là chương trình **chạy trên máy của mày**, tách khỏi website trên VPS. Nó viết storyboard mới từ prompt bằng Ollama, vẽ từng khung ảnh bằng ComfyUI và dựng clip dọc có phụ đề bằng FFmpeg. Camera lia/zoom theo cảnh; **không phải** model video tạo chuyển động cơ thể hay khớp khẩu hình. Không gửi prompt lên VPS, không cần API key hoặc gói ChatGPT. Không chạy các việc được kể trong prompt, không đụng tài khoản hoặc API key thật.

## Cài một lần
1. Python 3, [Ollama](https://docs.ollama.com/capabilities/structured-outputs) và một model local đã tải. Ví dụ trong PowerShell: `ollama pull qwen2.5:3b`. Để Ollama chạy ở `127.0.0.1:11434`.
2. [ComfyUI](https://docs.comfy.org/installation/system_requirements) chạy ở `127.0.0.1:8188` và một checkpoint **SD 1.5 hoặc SDXL dạng .safetensors**, đã nhận trong ComfyUI. Prototype dùng các node có sẵn, không cài custom node. Chọn checkpoint phù hợp GPU/VRAM. Giữ cả hai dịch vụ ở localhost, không cần mở ra mạng.
3. FFmpeg bản đầy đủ có filter `ass` và encoder H.264 `libx264` (vào PATH hoặc dùng `--ffmpeg`). Có thể kiểm tra: `ffmpeg -filters` và `ffmpeg -encoders`. Bản FFmpeg rút gọn trong app Windows cũ không phải mặc định cho công cụ này.

## Thử đúng một cảnh trước
Thay tên checkpoint bằng tên xuất hiện trong ComfyUI, không dùng đường dẫn. Từ thư mục này trong PowerShell:

```powershell
py .\xuong.py --prompt-file .\examples\200k.txt --checkpoint "ten-model.safetensors" --shots 1 --seconds 6 --width 432 --height 768 --steps 12 --out .\test-mot-canh
```

Nếu một cảnh ổn, bấm đúp `tao-clip.cmd`. Sửa `prompt.txt`, lưu và đóng Notepad, nhập tên model/checkpoint đã cài. Clip 25 giây nằm trong `ket-qua`. Muốn thử hướng màu/hình khác qua CLI có thể thêm `--style "cinematic rainy office, teal and amber"`.

```powershell
py .\xuong.py --prompt-file .\examples\200k.txt --checkpoint "ten-model.safetensors" --out .\test-nam-canh
```

## Thêm tiếng local (tùy chọn)
Mặc định có phụ đề, không có giọng đọc. Có thể cài Piper và tải giọng Việt trên **cùng máy**:

```powershell
py -m pip install piper-tts==1.4.2
py -m piper.download_voices vi_VN-vais1000-medium
py .\xuong.py --prompt-file .\examples\200k.txt --checkpoint "ten-model.safetensors" --voice-a .\vi_VN-vais1000-medium.onnx --out .\test-co-thoai
```

Thêm `--voice-b` nếu có model thứ hai. Không dùng voice clone hay âm thanh của một người thật. [Piper Python API](https://github.com/OHF-Voice/piper1-gpl/blob/main/docs/API_PYTHON.md) · [VAIS-1000](https://huggingface.co/rhasspy/piper-voices/blob/v1.0.0/vi/vi_VN/vais1000/medium/MODEL_CARD).

## Sửa và dựng lại
- `--plan-only`: chỉ cần Ollama, xuất storyboard JSON trước khi vẽ.
- `--from-plan some.json`: dùng storyboard có sẵn, không cần Ollama. Có thể sửa prompt của từng cảnh, phụ đề hoặc lời thoại.
- `--images-dir folder`: dùng ảnh có sẵn `01.png`, `02.png`, … (cũng hỗ trợ JPG/WebP); không cần ComfyUI. Dùng với `--from-plan` để ráp lại mà không gọi model.
- `--audio-dir folder`: dùng 01.wav, 02.wav… có sẵn, không cần cài Piper.
- Mỗi lượt xuất có thẻ `run.json` ghi rõ ảnh nạp từ tệp hay ComfyUI, kịch bản từ tệp hay Ollama. Thư mục lưu storyboard, từng ảnh và MP4.
- Để các cảnh cùng style, script lặp mô tả nhân vật và dùng chung bộ màu. Đây **không** phải khóa khuôn mặt; model có thể vẽ lệch mặt hoặc trang phục giữa các khung. Vẽ thử một cảnh trước rồi mới chạy đủ năm cảnh. Tool không tự đổi sang mẫu khác nếu model lỗi.

## Mở kết quả trong Xưởng trên VPS
Sau khi chạy, thư mục kết quả có `mo-trong-xuong.xuong.json`. Trên portal vào **Xưởng Clip → Gen Local → Mở gói .xuong.json**. Có thể sửa chữ, lưu bản chỉnh hoặc xuất lại. Ảnh và thoại ở trong tệp và trình duyệt, không upload lên VPS. Khi sửa lời thoại, tab gỡ đoạn tiếng cũ để tránh nội dung tiếng và chữ không khớp; sinh lại tiếng trên máy nếu cần.

## Đã kiểm tra ở đâu?
Giao tiếp hai dịch vụ loopback được test bằng máy chủ mẫu. Đường ráp ảnh thật từ tệp và xuất MP4 có thoại Piper được thử trong môi trường dev. Chưa xác nhận ComfyUI vẽ thật bằng checkpoint/GPU của người dùng, chưa chạy launcher .cmd trên máy Windows; luồng mở gói trong tab không gọi model.

`python -m unittest discover -s . -p "test_*.py" -v`


## Nếu tải gói thử có sẵn ảnh và thoại
Ngoài source trên GitHub, gói ZIP gửi trong chat có ảnh và thoại của đúng clip $200k. Dựng lại clip này không cần Ollama, ComfyUI hay Piper (vẫn cần Python và FFmpeg):

```powershell
py .\xuong.py --from-plan .\examples\200k-storyboard.json --images-dir .\examples\200k-images --audio-dir .\examples\200k-audio --out .\dung-lai-demo
```
