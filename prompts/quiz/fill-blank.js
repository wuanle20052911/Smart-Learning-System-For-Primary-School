module.exports = {
  generator: `DẠNG: fill-blank (điền chỗ trống).
question chứa đúng MỘT chỗ trống viết chính xác ___ (ba dấu gạch dưới). Chỉ điền một số, từ hoặc cụm từ ngắn có đáp án duy nhất.
Phân biệt tìm kết quả (12 + 7 = ___) và tìm thành phần (___ + 7 = 19): thay answer vào đúng vị trí để kiểm tra toàn bộ câu sau khi điền.
Nếu có đơn vị, đặt đơn vị ngoài chỗ trống và ghi rõ chỉ điền số; answer chỉ chứa giá trị, không kèm đơn vị, dấu bằng, lời dẫn hoặc nhiều phương án. Với từ/cụm từ, câu sau khi điền phải đúng ngữ pháp; tránh câu có nhiều từ đồng nghĩa đều hợp lý.
Phân số phải tối giản; nếu bằng số nguyên thì viết số nguyên. Số thập phân dùng dấu phẩy; nêu quy ước trong question khi cần. Không hỏi phép chia vô hạn nếu chưa nêu cách làm tròn.
Không viết đáp án ở phần khác của câu hỏi. Explanation trình bày cách tìm và thay lại đáp án.
Ví dụ: {"type":"fill-blank","question":"Điền số còn thiếu: ___ + 7 = 19.","answer":"12","explanation":"Số cần tìm là 19 - 7 = 12. Kiểm tra: 12 + 7 = 19."}`,
  reviewer: `DẠNG: fill-blank. Phải có đúng một ___ và một đáp án ngắn duy nhất. Thay answer vào chỗ trống rồi kiểm tra câu/phép tính hoàn chỉnh; không mặc định chỗ trống luôn là kết quả. Kiểm tra đơn vị không bị lặp hoặc thiếu, phân số tối giản, quy ước thập phân rõ ràng. Loại câu có nhiều cách điền hợp lý, đáp án lộ sẵn hoặc explanation không khớp.`
};
