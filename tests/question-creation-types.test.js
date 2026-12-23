const test = require('node:test');
const assert = require('node:assert/strict');
const { normalize: normalizeAssignment } = require('../controllers/assignmentController');
const { normalize: normalizeBankQuestion } = require('../controllers/questionBankController');

const multipleChoice = { type: 'multiple-choice', question: '2 + 3 bằng bao nhiêu?', options: ['4', '5', '6', '7'], answer: 1 };
const valid = [
  multipleChoice,
  { type: 'true-false', question: '2 + 3 = 6.', options: ['Đúng', 'Sai'], answer: 1 },
  { type: 'fill-blank', question: '___ + 3 = 5.', options: [], answer: '2' },
  { type: 'short-answer', question: '2 + 3 bằng bao nhiêu? Chỉ nhập số.', options: [], answer: '5' },
  { type: 'matching', question: 'Nối phép tính với kết quả.', options: [{ left: '1 + 1', right: '3' }, { left: '1 + 2', right: '2' }], answer: [1, 0] }
];

test('assignments and the question bank accept every supported question type', () => {
  const payload = normalizeAssignment({ title: 'Ôn tập', questions: valid });
  assert.deepEqual(payload.questions.map((question) => question.type), valid.map((question) => question.type));
  for (const question of valid) assert.equal(normalizeBankQuestion(question).type, question.type);
});

test('invalid questions of each type are rejected', () => {
  const invalid = [
    { ...multipleChoice, answer: 4 },
    { ...multipleChoice, options: ['4', '4', '6', '7'] },
    { ...valid[1], options: ['Đúng'] },
    { ...valid[2], answer: ' ' },
    { ...valid[3], answer: undefined },
    { ...valid[4], answer: [0, 0] },
    { ...multipleChoice, type: 'essay' }
  ];
  for (const question of invalid) {
    assert.throws(() => normalizeAssignment({ title: 'Ôn tập', questions: [question] }), /Câu hỏi 1/);
    assert.throws(() => normalizeBankQuestion(question));
  }
});
