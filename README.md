# Smart Learning System for Primary School

Dự án web hỗ trợ học tập cho học sinh tiểu học, dùng Gemini để tạo câu hỏi và Ollama chạy local cho chatbot tra cứu tài liệu. Ứng dụng dùng Supabase bên ngoài cho đăng nhập và dữ liệu; xem [AI_USAGE.md](./AI_USAGE.md) để biết kiến trúc AI, cách sử dụng, đánh giá và telemetry.

Tài liệu thiết kế, user stories, bảng truy vết, sơ đồ kiến trúc và ADR nằm trong [docs/PROJECT_DESIGN.md](./docs/PROJECT_DESIGN.md). Ánh xạ rubric và checklist deliverables nằm trong [EVALUATION_CRITERIA.md](./EVALUATION_CRITERIA.md).

## Tính năng

- Tạo tự động câu hỏi trắc nghiệm từ nội dung đầu vào
- Hỗ trợ upload file văn bản `.txt`, `.docx`, `.pdf` hoặc nhập nội dung thủ công
- Sinh câu hỏi theo chủ đề và số lượng yêu cầu
- Tự động kiểm tra và lọc câu hỏi không hợp lệ
- Chatbot hỏi đáp chỉ dựa trên Markdown trong Supabase Storage, tìm kiếm bằng Ollama embedding và hiển thị nguồn trích dẫn
- Phụ huynh đăng ký tài khoản, xem tiến độ/điểm mạnh-yếu và khuyến nghị dựa trên học sinh được quản trị viên liên kết
- Hội thoại chatbot chỉ tồn tại trong phiên giao diện hiện tại, không lưu vào Supabase
- Gemini tạo đề cần API key ở backend; Ollama vẫn chạy local cho chatbot và embedding

## Yêu cầu hệ thống

- Node.js 18+
- Ollama đã được cài đặt
- RAM đủ để chạy model local (khuyến nghị model `deepseek-r1:8b` trên máy mạnh)

## Cài đặt

1. Cài đặt Ollama tại: https://ollama.com/download
2. Mở terminal và bắt đầu Ollama:

   ```bash
   ollama serve
   ```

3. Pull model dùng cho dự án:

   ```bash
   ollama pull deepseek-r1:8b
   ollama pull llama3.2:3b
   ollama pull nomic-embed-text
   ```

4. Cài đặt dependency của project:

   ```bash
   npm install
   ```

5. Tạo file `.env` từ `.env.example`, rồi tự điền cấu hình Supabase, Gemini API key và Ollama cho môi trường của bạn. Không đưa giá trị bí mật vào README, image, frontend hoặc Git. Danh sách tên biến được ghi ở mục [Biến môi trường](#biến-môi-trường).

   `SUPABASE_SERVICE_ROLE_KEY` chỉ đặt ở backend `.env`, không bao giờ đưa vào React/frontend hoặc commit lên Git.

   Tạo đề dùng Gemini (`GEMINI_QUIZ_MODEL`, mặc định tiết kiệm hơn `gemini-3.5-flash-lite`), cần có `GEMINI_API_KEY` từ Google AI Studio. Khóa này chỉ đặt trong backend `.env` hoặc Environment trên máy chủ, không đưa vào frontend hay Git. Mỗi lần gọi có thời gian chờ riêng, mặc định 300 giây (`GEMINI_QUIZ_TIMEOUT_MS`); lỗi dịch vụ `503` được thử lại tối đa hai lần. Hệ thống tạo tối đa 3 câu mỗi lượt rồi kiểm tra đáp án. Nếu lượt sau quá thời gian, các câu đã được kiểm tra vẫn được trả về kèm trạng thái chưa đủ số lượng. Ollama chỉ còn dùng cho chatbot và embedding.

6. Tạo bảng profile người dùng trong Supabase:

   - Mở **SQL Editor** trong Supabase.
   - Chạy nội dung file `supabase/001_create_users.sql`.
   - Supabase Auth vẫn quản lý mật khẩu trong `auth.users`; bảng `public.users` chỉ lưu profile và role.

7. Bật đăng nhập Google (tùy chọn):

   - Trong Supabase Dashboard, mở **Authentication → Sign In / Providers → Google**, bật provider và nhập OAuth Client ID/Secret lấy từ Google Cloud Console.
   - Thêm URL callback do Supabase hiển thị (dạng `https://<project-ref>.supabase.co/auth/v1/callback`) vào **Authorized redirect URIs** của OAuth Client trong Google Cloud.
   - Trong **Authentication → URL Configuration**, đặt Site URL và thêm các URL ứng dụng được phép chuyển hướng, ví dụ `http://localhost:3000/auth/callback`, `http://localhost:5173/auth/callback` và URL production tương ứng.
   - Dùng nút **Tiếp tục với Google** trên màn hình đăng nhập/đăng ký. Tài khoản mới qua Google được tạo mặc định với vai trò học sinh; quản lý có thể đổi role từ Supabase như các tài khoản hiện có.

8. Tạo bảng bài học:

   - Trong **SQL Editor**, chạy tiếp nội dung file `supabase/002_create_lessons.sql`.
   - Nếu đã có tài khoản giáo viên từ trước, chạy thêm `supabase/003_sync_existing_user_roles.sql` để đồng bộ role.
   - Chạy `supabase/004_add_lesson_content.sql` để thêm nơi lưu nội dung Word/PDF của từng bài học.
   - Nếu bấm lưu vẫn bị lỗi quyền, chạy thêm `supabase/005_fix_lesson_policies.sql`.
   - Chạy `supabase/006_create_quiz_attempts.sql` để lưu lịch sử làm bài và cho phép giáo viên theo dõi kết quả.
   - Nếu đã chạy các migration trước đó, chạy thêm `supabase/009_store_quiz_answers.sql` để lưu đề, đáp án đã chọn và các câu trả lời sai.
   - Chạy `supabase/010_add_profile_details.sql` để cho phép học sinh cập nhật họ tên, giới tính và ngày sinh; lớp học chỉ được hiển thị.
   - Chạy `supabase/011_add_student_to_class.sql` để giáo viên thêm học sinh vào lớp bằng email.
   - Chạy `supabase/007_create_mvp_learning.sql` để tạo lớp học, môn/chủ đề/kỹ năng, bài tập, câu hỏi và lượt nộp bài.
   - Nếu gặp lỗi `infinite recursion detected in policy for relation classes/class_members`, chạy thêm `supabase/008_fix_class_rls_recursion.sql`.
   - Chạy `supabase/016_create_feedback.sql` để giáo viên xem bài nộp chi tiết và lưu nhận xét cho học sinh.
   - Chạy `supabase/023_create_risk_alerts.sql` để lưu riêng cảnh báo Learning Analytics, cập nhật cảnh báo đang mở và giữ lịch sử cảnh báo đã đóng.
   - Chạy `supabase/055_risk_alert_parent_notifications.sql` để bật email cảnh báo học tập cho phụ huynh. Mỗi ngày lúc 8:00 server tự đánh giá lại rủi ro của mọi học sinh (điểm thấp, điểm giảm, bỏ bài quá hạn) và gửi email cho phụ huynh khi có cảnh báo mới hoặc cảnh báo tăng từ "Theo dõi" lên "Cao". Admin có thể chạy ngay bằng `POST /api/admin/email/risk-alerts`. Cần `SUPABASE_SERVICE_ROLE_KEY`, `GMAIL_USER` và `GMAIL_APP_PASSWORD`.
   - Chạy `supabase/024_enforce_assignment_deadlines.sql` để chặn bài nộp hết hạn trực tiếp tại Supabase; bài tập không có hạn tiếp tục nhận bài.
   - Chạy `supabase/036_personalized_assignments.sql` để bật bài tập giao riêng cho một học sinh và cập nhật quyền truy cập theo người nhận.
   - Chạy `supabase/027_chatbot_supabase_storage.sql` để tạo vector store pgvector cho chatbot và các bảng lịch sử có RLS theo tài khoản.
   - Chạy `supabase/028_ai_usage_observability.sql` để lưu telemetry và cấp quyền tổng hợp thống kê AI cho backend.
   - Chạy lần lượt `supabase/049_admin_audit_logs.sql` và `supabase/050_admin_audit_log_decisions.sql` để lưu nhật ký thao tác quản trị, gồm cả truy cập bị từ chối. Backend cần `SUPABASE_SERVICE_ROLE_KEY` để ghi và đọc nhật ký; trang **Quản trị → Nhật ký** có bộ lọc người dùng, ngày, thao tác và kết quả.
   - Nếu đã áp dụng migration thống kê AI trước đây, chạy `supabase/032_remove_ai_usage_costs.sql` để bỏ dữ liệu chi phí ước tính khỏi database.
   - Chạy lần lượt `supabase/035_parent_portal.sql`, `supabase/036_parent_phone_link_requests.sql`, `supabase/037_fix_parent_link_request_status_ambiguity.sql` và `supabase/038_fix_parent_link_request_student_id_ambiguity.sql` để bật vai trò phụ huynh, số điện thoại hồ sơ và yêu cầu liên kết. Phụ huynh đăng ký tại màn hình đăng nhập rồi lưu số di động trong **Thông tin cá nhân**; học sinh chỉ gửi được yêu cầu đến số trùng với tài khoản phụ huynh. Yêu cầu hiển thị trong dashboard để phụ huynh xác nhận/từ chối (không gửi SMS). Quản trị viên vẫn có thể tạo liên kết trong **Quản lý tài khoản**. Dashboard chỉ tổng hợp dữ liệu của học sinh đã liên kết.
   - Nếu trước đây đã tạo bảng `lesson_chunks`, chạy `supabase/026_remove_lesson_chunks.sql` để xóa bảng và hàm tìm kiếm cũ.

  - Chạy `supabase/017_lesson_chapters_storage.sql` để liên kết bài học với chương, tạo bucket riêng tư `lesson-materials` và policy đọc các bucket mẫu `Math4`/`Chapter1`.
  - Tài khoản **Giáo viên** mở `http://localhost:3000/teacher` → **Bài học** để chọn môn, tạo chương, thêm, sửa hoặc xóa bài học và chọn nguồn file từ máy hoặc các bucket chương hiện có (`Math4`, `Chapter1`–`Chapter3`). Nội dung bài được lưu trong `public.lessons`; `source_bucket` và `source_path` giữ địa chỉ file để backend mở lại bằng signed URL.
  - Chạy `supabase/040_lesson_story_slides.sql` để bật truyện ảnh mở đầu bài học. Giáo viên có thể thêm tối đa 20 ảnh (JPG, PNG, WEBP hoặc GIF, tối đa 5 MB/ảnh), sắp xếp bằng kéo-thả hoặc nút mũi tên và thêm chú thích; học sinh xem lần lượt câu chuyện trước khi đọc bài.
  - Chạy `supabase/041_lesson_games.sql` để gắn trò chơi theo từng bài học (cột `lessons.game_slugs`). Migration tự gắn ba trò chơi số đến 100 000 cho các bài trước đây được nhận diện theo tiêu đề/nội dung.
  - Chạy `supabase/046_move_math_games_to_assignments.sql`, `supabase/047_restore_compare_lesson_game.sql` và `supabase/048_add_detective_pattern_game_type.sql` để chuyển các game sang **Bài tập trò chơi**, đồng thời chỉ giữ **Phố Số Chẵn Số Lẻ** và **So sánh số** trong danh sách game của bài học. So sánh số có ở cả hai nơi.
  - Chạy lần lượt `supabase/042_parent_teacher_messages.sql`, `supabase/052_parent_student_messages.sql`, `supabase/053_parent_student_message_attachments.sql`, `supabase/054_message_attachments_voice.sql` và `supabase/057_student_teacher_messages.sql` để bật nhắn tin (054 vẫn sửa bảng của 052/053 nên cần giữ thứ tự này). Chỉ có hai kiểu trò chuyện: **phụ huynh ↔ giáo viên** (theo từng con, bảng `parent_teacher_messages`) và **học sinh ↔ giáo viên** (bảng `student_teacher_messages`). Phụ huynh mở icon tin nhắn để thấy danh sách thầy cô đang dạy con; học sinh dùng icon chat cạnh bảng xếp hạng để nhắn với giáo viên các lớp mình học; giáo viên mở mục **Tin nhắn** trong trang giáo viên, nơi hội thoại với phụ huynh và với học sinh được gắn nhãn riêng và lọc được theo **Phụ huynh** / **Học sinh**. Giáo viên chỉ trao đổi được với học sinh trong lớp mình dạy và phụ huynh của các em. Trong một cuộc trò chuyện đã mở, hai bên có thể gửi ảnh JPG/PNG/WEBP/GIF, PDF, TXT hoặc ghi âm bằng micro (tối đa 5 MB). Tệp được lưu trong bucket riêng tư (`parent-teacher-chat-attachments`, `student-teacher-chat-attachments`) và chỉ tạo link có thời hạn cho thành viên được phép. Tin mới được kiểm tra định kỳ; chat học sinh–giáo viên còn nhận Supabase Realtime (RLS chỉ cho hai người trong cuộc đọc). API: `GET /api/messages/threads` và `GET /api/messages/unread` gộp mọi cuộc trò chuyện của người dùng (mỗi mục có `kind` là `parent` hoặc `student`); `GET/POST /api/messages/threads/:studentId/:otherId` cho phụ huynh–giáo viên; `GET/POST /api/messages/student-threads/:studentId/:teacherId` cho học sinh–giáo viên.
  - Chat gia đình phụ huynh ↔ học sinh đã bị gỡ khỏi giao diện và API. Bảng `parent_student_messages` và bucket `family-chat-attachments` (từ `052_parent_student_messages.sql`, `053_parent_student_message_attachments.sql`) được giữ nguyên trong cơ sở dữ liệu để không mất dữ liệu cũ nhưng không còn được dùng.
  - Nếu danh sách môn/chương thiếu dữ liệu từ các bài học đã có, chạy `supabase/019_sync_catalog_from_lessons.sql` trong Supabase SQL Editor để đồng bộ `subjects`, `topics` và `lessons.topic_id` từ `lessons.subject`/`lessons.topic`. Có thể chạy lại an toàn sau khi thêm bài học; tải lại trang **Bài học** sau khi chạy.
  - Chạy `supabase/019_backfill_lesson_source_filenames.sql` để điền `source_filename` còn thiếu từ `source_path` cho bài học thuộc `Chapter1`–`Chapter3`.
  - Chạy `supabase/022_fix_chapter_lesson_material_paths.sql` để sửa liên kết `C2B4.docx`–`C2B6.docx` sang các file thực có `Chapter1/C1B4.docx`–`C1B6.docx`.
  - Chạy `supabase/018_create_question_bank.sql` để tạo bảng `questions`, nơi giáo viên lưu và tái sử dụng câu hỏi trong ngân hàng câu hỏi.
  - Chạy `supabase/020_link_questions_to_lessons.sql` để lưu liên kết lesson trên bài tập, từng câu hỏi trong bài tập và câu hỏi ngân hàng; migration cũng gắn lesson cho các câu hỏi thuộc bài tập đã có.
  - Chạy `supabase/021_student_practice_question_access.sql` để cho phép học sinh đọc câu hỏi ngân hàng thuộc bài học đã xuất bản và dùng nút **Luyện tập ngay** trong bài học.
  - Tài khoản đăng ký với vai trò **Giáo viên** có thể mở `http://localhost:3000/teacher` để thêm, sửa, xoá và xuất bản bài học.
  - Trong **Bài tập**, giáo viên chọn một học sinh để hệ thống phân tích kết quả theo bài học (dưới 70% đúng) và lấy tối đa 10 câu tương ứng từ ngân hàng câu hỏi làm bài ôn cá nhân; giáo viên có thể kiểm tra/chỉnh sửa rồi mới giao. Bài tập chung cho lớp vẫn hỗ trợ tạo câu hỏi bằng Gemini từ bài học hoặc tài liệu.
  - Trong mục **Bài tập**, nút **Nạp toàn bộ file mẫu từ Supabase Storage** đọc các file PDF, DOCX, TXT, Markdown, CSV và JSON từ cả hai bucket `Math4` và `Chapter1`; nội dung đã trích xuất được dùng trực tiếp làm nguồn cho AI tạo câu hỏi.

   - Trang học sinh chỉ hiển thị các bài học đã được giáo viên xuất bản.

8. Chạy frontend ở chế độ phát triển:

   ```bash
   npm run dev
   ```

   Lệnh này tự tạo môi trường Python và cài dependencies TTS ở lần chạy đầu, sau đó khởi động cùng
   lúc Vite, backend và TTS; nhấn `Ctrl+C` để dừng tất cả.

9. Tạo hoặc cập nhật vector store cho chatbot từ Supabase Storage:

   ```bash
   npm run kb:ingest
   ```

   Chạy lần lượt migration `supabase/027_chatbot_supabase_storage.sql`, `supabase/028_chatbot_multi_file_search.sql` và `supabase/029_disable_chat_history_storage.sql` trong Supabase SQL Editor; migration đầu tạo bucket riêng tư `Math4mdfile`, migration thứ hai bật tìm kiếm trên nhiều file, migration cuối vô hiệu hóa quyền và hàm lưu lịch sử cũ mà không xóa dữ liệu đã tồn tại. Tải file `.md` lên bucket đó (có thể đặt trong thư mục con). `KB_STORAGE_BUCKET` chọn bucket; `KB_STORAGE_PREFIX` không bắt buộc và có thể giới hạn việc quét vào một thư mục. Khi có câu hỏi, chatbot quét danh sách file Markdown, tự thêm file mới, cập nhật file đã đổi và bỏ vector của file đã xóa; vì vậy file mới được nạp tự động trước khi chatbot trả lời câu hỏi kế tiếp. Lệnh `npm run kb:ingest` cũng quét và đồng bộ toàn bucket thủ công. Chatbot tải Markdown bằng service role ở backend, chia theo mục, tạo embedding bằng Ollama (`nomic-embed-text`) và lưu vector trong Supabase pgvector. `SUPABASE_SERVICE_ROLE_KEY` chỉ được dùng ở server, không đưa vào frontend. Vector được xếp hạng bằng cosine similarity; mặc định lấy 4 đoạn gần nhất và chỉ dùng đoạn đạt ngưỡng tương đồng cấu hình. Nội dung chat chỉ nằm trong giao diện hiện tại; đóng hoặc tải lại trang sẽ mất. Có thể ép tạo lại toàn bộ vector:

   ```bash
   npm run kb:ingest -- --rebuild
   ```

   Cả embedding lẫn model trả lời đều chạy qua Ollama. Chatbot chỉ gửi các đoạn có bằng chứng vào model, kiểm tra ID nguồn model trả về và từ chối câu trả lời không có trích dẫn hợp lệ. Nút **Xem các đoạn truy xuất** trong cửa sổ chat hiển thị các đoạn top‑K cùng điểm tương đồng để kiểm tra luồng tìm kiếm.

   Vite chạy tại `http://localhost:5173`, backend tại port `3000` và TTS tại port `8000`.

   ### TTS tiếng Việt cho chatbox học tập

   Chatbox trợ lý học tập dùng widget `vi-tts-chatbox` nằm trong thư mục `vi-tts-chatbox`.
   Mỗi tin bot có nút đọc, có thể bật tự đọc và điều chỉnh tốc độ, âm lượng. Chatbox dùng một giọng
   Edge Neural tiếng Việt cố định, không có lựa chọn giọng hay hiệu ứng robot và không tự chuyển sang
   giọng trình duyệt khi server TTS không khả dụng; lỗi sẽ được hiển thị trong chatbox.

   `npm run dev`, `npm run serve`, `npm start` và `node server.js` tự khởi động backend TTS;
   ở lần chạy đầu, script tự tạo virtualenv riêng và cài các gói từ
   `vi-tts-chatbox/server/requirements.txt`. Cần cài Python trước (Windows: `py -3`; macOS/Linux:
   `python3`). Backend TTS mặc định là Edge (cần internet). Dùng `npm run tts` nếu chỉ muốn chạy TTS.

   Demo độc lập: `http://localhost:3000/tts-demo`. Có thể đặt `TTS_BASE_URL` và `TTS_API_KEY` trong
   `.env` nếu server TTS chạy ở máy khác; khi dùng TTS external, ứng dụng không tự khởi động server TTS local.

   Hoặc chạy bản production; lệnh này build frontend rồi tự khởi động backend và TTS:

   ```bash
   npm start
   ```
9. Mở trình duyệt tại:

   ```text
   http://localhost:3000
   ```

   Trang đăng nhập/đăng ký nằm tại `/` (route `/auth` sẽ chuyển về `/`).

### Tài khoản demo và kiểm tra theo vai trò

Repository không chứa URL deployment công khai hoặc tài khoản/mật khẩu demo dùng chung. Tài khoản phải được tạo trong project Supabase của từng môi trường; không dùng thông tin đăng nhập mẫu hoặc mật khẩu dùng chung trong tài liệu.

| Vai trò | Cách tạo tài khoản demo |
|---|---|
| Học sinh | Đăng ký ở trang đăng nhập. Tài khoản đăng ký công khai được cấp vai trò học sinh. |
| Giáo viên | Đăng nhập bằng tài khoản quản trị, tạo giáo viên tại mục quản lý nhanh, rồi đăng nhập bằng tài khoản giáo viên vừa tạo. |
| Quản trị viên đầu tiên | Chủ project tạo user qua Supabase Auth Admin/Dashboard, xác nhận hồ sơ ở `public.users`, rồi cập nhật role `admin` trong Supabase SQL Editor bằng UUID của user vừa tạo. Không cấp role admin cho tài khoản công khai. |

Để demo, đăng nhập từng vai trò bằng tài khoản do bạn tự tạo, kiểm tra quyền tương ứng, và tạo lớp/bài tập/dữ liệu học thử. Dùng tài khoản thử nghiệm riêng, không đưa mật khẩu hoặc access token vào README, issue hay ảnh chụp màn hình.

Ví dụ cấp vai trò quản trị cho user bootstrap (thay placeholder bằng UUID lấy từ Supabase Auth Dashboard; chỉ chủ project thực hiện):

```sql
update public.users
set role = 'admin'
where id = '<AUTH_USER_UUID>';
```

### Biến môi trường

README chỉ mô tả mục đích biến; `.env.example` là mẫu để sao chép. Không điền giá trị bí mật trong README.

| Biến | Mục đích |
|---|---|
| `SUPABASE_URL` | URL project Supabase |
| `SUPABASE_ANON_KEY` | Khóa public/anon dùng phía server cho truy cập theo phiên người dùng |
| `SUPABASE_SERVICE_ROLE_KEY` | Khóa quản trị chỉ dùng ở backend |
| `PORT` | Cổng HTTP của ứng dụng |
| `OLLAMA_BASE_URL` | Địa chỉ Ollama dùng cho chatbot và embedding; trên Render phải là máy Ollama truy cập được từ backend |
| `OLLAMA_MODEL` | Model dự phòng cho chatbot |
| `GMAIL_USER` | Gmail dùng làm người gửi SMTP |
| `GMAIL_APP_PASSWORD` | App Password 16 ký tự của Gmail (không phải mật khẩu đăng nhập) |
| `GMAIL_NOTIFICATION_TO` | Gmail nhận thông báo tin nhắn; bỏ trống để mặc định gửi về `GMAIL_USER` |
| `GMAIL_CRITICAL_TO` | Gmail nhận cảnh báo lỗi nghiêm trọng; mặc định dùng `GMAIL_NOTIFICATION_TO` |
| `APP_PUBLIC_URL` | Đường dẫn ứng dụng gửi trong email tài khoản |
| `EMAIL_AUTOMATION_ENABLED` | `true` để chạy nhắc nhở hàng ngày và báo cáo tuần; `false` để tắt |
| `GEMINI_API_KEY` | Khóa Gemini API dùng riêng ở backend để tạo và kiểm tra câu hỏi |
| `GEMINI_QUIZ_MODEL` | Model Gemini tạo và kiểm tra câu hỏi; mặc định tiết kiệm hơn `gemini-3.5-flash-lite` |
| `GEMINI_QUIZ_TIMEOUT_MS` | Thời gian chờ mỗi lần tạo/kiểm tra câu hỏi, tính bằng mili giây; mặc định 300000 |
| `OLLAMA_CHAT_MODEL` | Model ưu tiên cho chatbot |
| `OLLAMA_EMBEDDING_MODEL` | Model tạo embedding cho truy xuất tài liệu |
| `KB_TOP_K` | Số đoạn tài liệu lấy khi truy xuất |
| `KB_MIN_SIMILARITY` | Ngưỡng tương đồng tối thiểu của đoạn truy xuất |
| `KB_STORAGE_BUCKET` | Bucket Supabase Storage chứa tài liệu Markdown |
| `KB_STORAGE_PREFIX` | Thư mục con tùy chọn trong bucket |

## Kiến trúc ứng dụng

Frontend sử dụng React và Vite:

- `index.html`: entrypoint của Vite.
- `src/main.jsx`: khởi tạo React và render `App`.
- `src/App.jsx`: điều hướng client-side, kiểm tra session và phân quyền.
- `src/pages/AdminPage.jsx`: trang quản trị hệ thống.
- `src/pages/TeacherPage.jsx`: dashboard giáo viên.
- `src/pages/StudentHomePage.jsx`: trang học tập của học sinh.
- `src/pages/AuthPage.jsx`: đăng nhập và đăng ký.
- `src/pages/AccountPage.jsx`: thông tin cá nhân và lịch sử làm bài.
- `src/components/`: các thành phần UI dùng chung như header, thương hiệu và phân quyền.
- `src/features/assignments/`: tạo bài tập AI, bài tập được giao và xử lý nộp bài.
- `src/features/lessons/`: hiển thị bài học và khởi tạo bài tập AI từ bài học.
- `services/knowledgeBase.js`, `services/aiPolicy.js`, `services/aiUsage.js`: lập chỉ mục/truy xuất tài liệu, policy chat và telemetry AI ở backend.
- `src/services/`: gọi API, đọc session, điều hướng và đăng xuất.
- `src/styles.css`: style dùng chung của ứng dụng React.
- `public/css/`: style theo từng khu vực, được tải theo route.

Backend sử dụng Express theo mô hình routes/controllers/models:

- `routes/authRoutes.js`: định tuyến đăng nhập và API tạo tài khoản giáo viên dành riêng cho quản lý.
- `controllers/authController.js`: kiểm tra input và định dạng response.
- `models/userModel.js`: giao tiếp với Supabase Auth.
- `supabase/002_create_lessons.sql`: bảng bài học và chính sách RLS.
- `supabase/016_create_feedback.sql`: bảng nhận xét bài nộp và chính sách truy cập cho giáo viên/học sinh.
- `server.js`: khởi tạo Express, đăng ký API, phục vụ thư mục `dist` và tài nguyên tĩnh.

Các giao diện HTML/JavaScript cũ trong `views/`, `client/` và `public/js/`
đã được loại bỏ; toàn bộ giao diện hiện tại chạy từ React/Vite.

## API chính

Các API tạo và tải đề yêu cầu access token Supabase trong header
`Authorization: Bearer <access_token>`. Người dùng chưa đăng nhập sẽ được
chuyển tới `/auth`.

### POST /api/generate-quiz

Tạo câu hỏi trắc nghiệm từ `systemPrompt` và `userPrompt`.

Request mẫu:

```json
{
  "systemPrompt": "Bạn là giáo viên tiểu học. Hãy tạo câu hỏi trắc nghiệm theo đúng định dạng JSON.",
  "userPrompt": "Tạo 5 câu hỏi môn Toán lớp 3 về phép cộng và trừ."
}
```

Response mẫu:

```json
{
  "content": [
    {
      "type": "text",
      "text": "[{\"question\":\"...\",\"options\":[\"A\",\"B\",\"C\",\"D\"],\"correctIndex\":0,\"explanation\":\"...\"}]"
    }
  ],
  "raw": {
    "questionsGenerated": 5,
    "requestedCount": 5
  }
}
```

### Truyện ảnh bài học và trò chơi nối tiếp

Mỗi bài học có thể gắn các trò chơi HTML độc lập còn có trong `services/lessonGames.json`. Hiện mục **Trò chơi sau bài học** có **Phố Số Chẵn Số Lẻ**, **So sánh số** và các game **Trạng Tí** cho Toán lớp 4 (Bài 4–10, 12–15; dùng chung `public/games/trang-ti-engine.js` và `trang-ti-engine.css`); So sánh số cũng có thể được giao riêng trong **Bài tập trò chơi**. Các game còn lại được giao tại **Bài tập trò chơi**, nơi giáo viên có thể chỉnh câu hỏi/đáp án trước khi giao. Chạy `supabase/041_lesson_games.sql`, `supabase/046_move_math_games_to_assignments.sql`, `supabase/047_restore_compare_lesson_game.sql` và `supabase/048_add_detective_pattern_game_type.sql` để đồng bộ danh mục và loại trò chơi với cơ sở dữ liệu. Bài có truyện ảnh: học sinh xem hết các ảnh rồi mới mở màn chọn trò chơi. Bài không có truyện: nút **Chơi trò chơi** nằm cạnh các nút luyện tập.

File game nằm trong repo (không tải lên Supabase) để code chạy trong app luôn được xem qua PR. Thêm một trò chơi mới:

1. Tạo `public/games/<slug>.html` (dùng chung `public/games/game-ui.css`).
2. Thêm một mục vào `services/lessonGames.json` với `slug`, `href`, `icon`, `title`, `description`. Server chỉ chấp nhận slug có trong danh mục này.
3. Mở trang soạn bài và tích chọn trò chơi cho bài học.

## Lưu ý

- Tạo câu hỏi cần `GEMINI_API_KEY`; chatbot và embedding cần Ollama chạy cùng các model cần thiết.
- Nếu Gemini API key/quota không hợp lệ, server trả lỗi rõ ràng; giữ khóa ở backend, không đưa vào React/frontend.
- Nếu máy bạn mạnh hơn, bạn có thể thay model ở `.env` thành `deepseek-r1:14b` hoặc các model khác phù hợp.
- Model mặc định để tạo câu hỏi: `gemini-3.5-flash-lite` (có thể đổi bằng `GEMINI_QUIZ_MODEL`).
- Kết quả đánh giá policy, cách chạy bộ kiểm thử và giới hạn của benchmark được ghi trong [AI_USAGE.md](./AI_USAGE.md).

## Xử lý sự cố

Nếu app không chạy:

```bash
ollama serve
ollama list
```

Nếu model chưa có:

```bash
ollama pull deepseek-r1:8b
```

Sau đó chạy lại:

```bash
npm start
```
### Chat trợ lý học tập

Chat sử dụng model Ollama được cấu hình trong `OLLAMA_CHAT_MODEL`. Nội dung hội thoại không được lưu trên server hoặc gửi làm lịch sử cho model; các câu hỏi được trả lời dựa trên nội dung truy xuất từ kho tài liệu.

### Chất lượng câu hỏi giáo viên
Chọn lớp, mức độ và yêu cầu riêng trước khi tạo. Backend dùng JSON schema theo dạng câu hỏi, kiểm tra số học đơn giản bằng phân số chính xác, rồi gọi model phản biện đáp án. Câu không đạt được tạo bù tối đa ba lượt; có thể trả bộ ngắn hơn số yêu cầu để không chèn câu sai. Trắc nghiệm và vế phải nối cặp được đảo nhưng giữ đúng chỉ số đáp án. Giáo viên vẫn cần duyệt nội dung trước khi giao. Prompt nằm trong prompts/quiz.js, phiên bản quiz-generator-v2. Thời gian chờ toàn bộ tối đa 180 giây.
