module.exports = {
  generator: `DẠNG: short-answer (trả lời ngắn).
Chỉ hỏi MỘT giá trị, từ hoặc cụm từ ngắn có đáp án xác định để chấm tự động. Không dùng chỗ trống ___; không yêu cầu trình bày cách giải, liệt kê nhiều ý, nêu cảm nghĩ hoặc giải thích bằng văn bản trong câu trả lời.
question phải chỉ rõ đại lượng cần tìm và định dạng trả lời. Nếu có đơn vị, nêu đơn vị trong question và yêu cầu chỉ nhập số; answer không chứa đơn vị, lời dẫn, dấu bằng hoặc danh sách đáp án.
Phân số viết a/b tối giản; nếu bằng số nguyên thì viết số nguyên. Nêu yêu cầu này trong question khi đáp án là phân số. Số thập phân dùng dấu phẩy; nêu cách làm tròn nếu cần. Với đáp án chữ, tránh câu có nhiều từ đồng nghĩa hợp lý.
Explanation chứa cách giải cụ thể; answer chỉ chứa kết quả cuối cùng.
Ví dụ: {"type":"short-answer","question":"Lan có 12 viên bi và được cho thêm 7 viên. Lan có tất cả bao nhiêu viên bi? Chỉ nhập số.","answer":"19","explanation":"Số viên bi Lan có là 12 + 7 = 19 (viên)."}`,
  reviewer: `DẠNG: short-answer. Tự giải và xác nhận câu chỉ yêu cầu một kết quả ngắn, duy nhất. answer phải phù hợp hướng dẫn nhập: số không kèm đơn vị khi yêu cầu chỉ nhập số; phân số tối giản; quy ước thập phân và làm tròn rõ ràng. Loại câu hỏi nhiều ý, mở, có nhiều đáp án chữ tương đương, hoặc answer chứa cả lời giải. Kiểm tra explanation độc lập với answer.`
};
