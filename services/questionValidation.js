const QUESTION_TYPES = new Set(['multiple-choice', 'true-false', 'fill-blank', 'matching', 'short-answer']);
const blank = (value) => !(typeof value === 'string' || typeof value === 'number') || !String(value).trim();

function questionError(question = {}) {
  if (!QUESTION_TYPES.has(question.type) || typeof question.question !== 'string' || !question.question.trim()) return 'Câu hỏi không hợp lệ hoặc dạng câu hỏi chưa được hỗ trợ.';
  const options = Array.isArray(question.options) ? question.options : [];
  if (question.type === 'multiple-choice' && (options.length !== 4 || !options.every((option) => typeof option === 'string' && option.trim())
    || new Set(options.map((option) => option.trim().toLocaleLowerCase('vi-VN'))).size !== 4
    || !Number.isInteger(question.answer) || question.answer < 0 || question.answer >= 4)) return 'Câu trắc nghiệm cần 4 lựa chọn khác nhau và một đáp án đúng.';
  if (question.type === 'true-false' && (options.length !== 2 || !Number.isInteger(question.answer) || question.answer < 0 || question.answer > 1)) return 'Câu đúng/sai cần 2 lựa chọn và đáp án hợp lệ.';
  if ((question.type === 'fill-blank' || question.type === 'short-answer') && blank(question.answer)) return 'Câu điền/trả lời ngắn cần có đáp án.';
  if (question.type === 'matching' && (options.length < 2
    || !options.every((pair) => pair && typeof pair.left === 'string' && pair.left.trim() && typeof pair.right === 'string' && pair.right.trim())
    || !Array.isArray(question.answer) || question.answer.length !== options.length
    || new Set(question.answer).size !== options.length
    || !question.answer.every((answer) => Number.isInteger(answer) && answer >= 0 && answer < options.length))) return 'Câu nối cột cần các cặp và đáp án hợp lệ.';
  return '';
}

module.exports = { QUESTION_TYPES, questionError };
