export const QUESTION_TYPES = [
  ['multiple-choice', 'Trắc nghiệm · 4 lựa chọn'],
  ['true-false', 'Đúng / Sai'],
  ['fill-blank', 'Điền vào chỗ trống'],
  ['short-answer', 'Trả lời ngắn'],
  ['matching', 'Nối cột']
];

export const questionTypeLabel = (type) => QUESTION_TYPES.find(([value]) => value === type)?.[1] || type;

export function blankQuestion(type) {
  if (type === 'true-false') return { type, question: 'Nhập mệnh đề cần xét đúng hay sai', options: ['Đúng', 'Sai'], answer: 0, explanation: '' };
  if (type === 'fill-blank') return { type, question: 'Điền số còn thiếu: ___ + 2 = 5.', options: [], answer: '3', explanation: '' };
  if (type === 'short-answer') return { type, question: 'Nhập câu hỏi cần trả lời ngắn', options: [], answer: '', explanation: '' };
  if (type === 'matching') return { type, question: 'Nối mỗi vế trái với vế phải phù hợp.', options: [{ left: '', right: '' }, { left: '', right: '' }, { left: '', right: '' }], answer: [0, 1, 2], explanation: '' };
  return { type: 'multiple-choice', question: 'Nhập câu hỏi mới', options: ['', '', '', ''], answer: 0, explanation: '' };
}
