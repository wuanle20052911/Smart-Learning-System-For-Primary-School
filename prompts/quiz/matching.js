module.exports = {
  generator: `DẠNG: matching (nối cặp).
Mỗi câu có 3 đến 5 pairs. Mỗi pair chứa left và right; toàn bộ left tạo cột trái, toàn bộ right tạo cột phải. Các vế trái khác nhau; các vế phải khác nhau cả nội dung lẫn GIÁ TRỊ (1 và 2/2 là trùng).
Mỗi left có đúng một right phù hợp và mỗi right được dùng đúng một lần. Không tạo hai phép tính có cùng kết quả. Các cặp cùng một tiêu chí nối, cùng dạng và đơn vị rõ ràng.
Để giảm lỗi chỉ số, khi sinh đặt right đúng của mỗi left trong cùng pair và trả correctMatches=[0,1,2] cho 3 cặp, [0,1,2,3] cho 4 cặp hoặc [0,1,2,3,4] cho 5 cặp. Hệ thống tự đảo cột phải sau khi kiểm tra.
Explanation giải thích TỪNG cặp bằng nội dung, không theo chữ cái hoặc vị trí vì cột phải sẽ bị đảo.
Ví dụ: {"type":"matching","question":"Nối mỗi phép tính với kết quả đúng.","pairs":[{"left":"12 + 7","right":"19"},{"left":"15 - 6","right":"9"},{"left":"4 × 3","right":"12"}],"correctMatches":[0,1,2],"explanation":"12 + 7 = 19; 15 - 6 = 9; 4 × 3 = 12."}`,
  reviewer: `DẠNG: matching. Một câu có nhiều pairs vẫn CHỈ LÀ MỘT CÂU HỎI, trả một review cho toàn bộ câu. Tự giải từng left, đối chiếu pairs[correctMatches[i]].right; chỉ duyệt nếu TẤT CẢ ánh xạ đúng. Chỉ số bắt đầu từ 0, phải là hoán vị đủ các vị trí. Không mặc định ánh xạ đúng vì chỉ số trùng vị trí. Kiểm tra không có hai vế phải tương đương hoặc hai vế trái cùng đáp án, không có quan hệ nhiều-một; explanation giải thích đủ mọi cặp.`
};
