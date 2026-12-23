module.exports = {
  generator: `DẠNG: true-false (đúng/sai).
question là MỘT mệnh đề khẳng định hoàn chỉnh có thể xác định đúng hoặc sai; không phải câu hỏi mở, không ghép nhiều ý. Tránh phủ định kép và từ mơ hồ.
options luôn là ["Đúng","Sai"]. correctIndex=0 nếu mệnh đề đúng; correctIndex=1 nếu mệnh đề sai. Mệnh đề được phép cố ý sai, nhưng explanation phải chỉ ra kết quả đúng và vì sao sai.
Nếu tạo từ 2 câu trở lên, có cả mệnh đề đúng và sai khi học liệu cho phép. Explanation không dùng nhãn A/B hoặc thứ tự phương án.
Ví dụ: {"type":"true-false","question":"Tổng của 12 và 7 bằng 20.","options":["Đúng","Sai"],"correctIndex":1,"explanation":"12 + 7 = 19, khác 20 nên mệnh đề sai."}`,
  reviewer: `DẠNG: true-false. Xác định giá trị đúng/sai của toàn bộ mệnh đề, rồi so với correctIndex: 0=Đúng, 1=Sai. Không loại chỉ vì mệnh đề sai: mệnh đề sai đi kèm chọn Sai và giải thích đúng phải được duyệt. Ví dụ 12+7=20 với correctIndex=1 và giải thích 12+7=19 là hợp lệ. Loại câu ghép nhiều ý hoặc giải thích mâu thuẫn với lựa chọn.`
};
