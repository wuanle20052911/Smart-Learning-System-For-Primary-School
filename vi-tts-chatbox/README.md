# vi-tts-chatbox — TTS tiếng Việt dùng cho mọi chatbox

Một server TTS nhỏ + một widget JS. Chatbox nào (web, React, Vue, widget nhúng, Botpress, Rasa web chat, tự viết...) cũng gắn được bằng vài dòng.

```
Chatbox ──(vi-tts.js)──► POST /v1/audio/speech ──► chuẩn hoá tiếng Việt ──► Backend (Valtec/VITS · Edge · lệnh bất kỳ)
```

## 1. Chạy server

```bash
cd server
pip install -r requirements.txt
TTS_BACKEND=dummy uvicorn app:app --port 8000      # test giao diện, không cần model
TTS_BACKEND=edge  uvicorn app:app --port 8000      # giọng vi-VN thật (cần internet)
```

Mở http://localhost:8000/demo để thử.

### Dùng model của bạn (Valtec TTS / VITS / FastSpeech2 / Piper...)

Backend `command` gọi một lệnh bất kỳ ghi file wav ra `{out}`:

```bash
export TTS_BACKEND=command
export TTS_CWD=/duong/dan/valtec-tts
export TTS_VOICES="speaker1,speaker2"
export TTS_CMD='python infer.py --model_dir ./pretrained --text {text} --speaker {voice} --output {out}'
uvicorn app:app --port 8000
```

Hãy chỉnh tham số cho khớp CLI thật của `infer.py` trong repo của bạn (mình chưa thấy file đó nên chưa thể đảm bảo tên tham số). Lưu ý: mỗi lần gọi sẽ nạp lại model, chậm. Muốn nhanh, thêm một lớp backend Python nạp model một lần trong `backends.py` (kế thừa `Backend`, viết hàm `synth`).

### Biến môi trường

| Biến | Ý nghĩa | Mặc định |
|---|---|---|
| `TTS_BACKEND` | `dummy` / `edge` / `command` | `dummy` |
| `TTS_API_KEY` | Nếu đặt, client phải gửi `Authorization: Bearer ...` | trống |
| `TTS_CORS` | Danh sách origin, phân tách bằng dấu phẩy | `*` |
| `TTS_MAX_CHARS` | Giới hạn ký tự mỗi yêu cầu | 2000 |
| `TTS_CACHE` | Số câu cache trong bộ nhớ | 128 |

## 2. Gắn vào chatbox

```html
<script src="https://YOUR_SERVER/vi-tts.js"></script>
<script>
  const tts = ViTTS.init({ server: "https://YOUR_SERVER", voice: "vi-VN-HoaiMyNeural" });
  tts.attach({ container: "#messages", messageSelector: ".bot-message", autoRead: true });
</script>
```

- Mỗi tin bot có thêm nút 🔊; `autoRead: true` tự đọc tin mới sau khi streaming dừng khoảng 0,9 giây.
- Đọc thủ công: `tts.speak("Xin chào")`, dừng: `tts.stop()`.
- Sự kiện: `tts.on("start" | "sentence" | "end" | "stop" | "error", fn)`.
- Nếu server lỗi, widget tự rơi về `speechSynthesis` của trình duyệt (`fallbackBrowser`).
- Văn bản dài được tách câu, tải trước câu kế tiếp nên phát liền mạch.

### Không dùng JS? Gọi API trực tiếp (tương thích OpenAI)

```bash
curl -X POST http://localhost:8000/v1/audio/speech \
  -H "Content-Type: application/json" \
  -d '{"input":"Xin chào, hôm nay là 06/12/2026","voice":"default","speed":1.0}' -o out.audio
```

Có thể trỏ SDK OpenAI (`base_url=http://localhost:8000/v1`) vào đây cho các framework chatbot đã hỗ trợ OpenAI TTS.

## 3. Chuẩn hoá văn bản

`server/normalize.py` đọc đúng: số (`1.234.567`, `3,14`), ngày `06/12/2026`, giờ `17:30`, tiền `150.000đ`, đơn vị (`5km`, `20%`), viết tắt (`TP.HCM`, `AI`), bỏ markdown, link, code và emoji. Thêm quy tắc riêng vào các bảng `ABBR`, `UNITS`.

## 4. Docker

```bash
docker build -t vi-tts .
docker run -p 8000:8000 -e TTS_BACKEND=edge vi-tts
```

## Cấu trúc

```
server/  app.py · backends.py · normalize.py · requirements.txt
client/  vi-tts.js
examples/demo.html
```
