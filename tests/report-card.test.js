const test = require('node:test');
const assert = require('node:assert/strict');

const reportCard = require('../services/reportCard');
const reportCardModel = require('../models/reportCardModel');
const { show, saveComment } = require('../controllers/reportCardController');

const CLASS_ID = '11111111-1111-4111-8111-111111111111';
const STUDENT_ID = '33333333-3333-4333-8333-333333333333';
const NOW = Date.parse('2026-12-09T05:00:00Z');
const period = { from: '2026-09-01', to: '2026-12-09' };
const classInfo = { id: CLASS_ID, name: 'Lớp 3A', grade: 'Khối 3', created_by: 'admin-1', assigned_teacher_id: 'teacher-1' };
const student = { id: STUDENT_ID, full_name: '  Nguyễn Minh An ', email: 'an@example.com', avatar_url: null };

const assignments = [
  { id: 'a1', title: 'Phép cộng', due_at: '2026-09-12T10:00:00Z', created_at: '2026-09-05T00:00:00Z' },
  { id: 'a2', title: 'Bảng nhân', due_at: '2026-10-03T10:00:00Z', created_at: '2026-09-25T00:00:00Z' },
  { id: 'a3', title: 'Viết đoạn văn', due_at: '2026-12-05T10:00:00Z', created_at: '2026-11-28T00:00:00Z' },
  { id: 'a4', title: 'Chưa đến hạn', due_at: '2026-12-09T15:00:00Z', created_at: '2026-12-01T00:00:00Z' },
  { id: 'a5', title: 'Bài riêng của bạn khác', due_at: null, created_at: '2026-10-01T00:00:00Z', target_student_id: 'someone-else' },
  { id: 'a6', title: 'Năm học trước', due_at: '2026-05-20T10:00:00Z', created_at: '2026-05-10T00:00:00Z' },
  { id: 'a7', title: 'Ôn tập không hạn', due_at: null, created_at: '2026-11-10T00:00:00Z', target_student_id: STUDENT_ID }
];
const submissions = [
  { id: 's1-old', assignment_id: 'a1', student_id: STUDENT_ID, score: 60, correct_count: 6, total_questions: 10, submitted_at: '2026-09-10T08:00:00Z' },
  { id: 's1', assignment_id: 'a1', student_id: STUDENT_ID, score: 100, correct_count: 10, total_questions: 10, submitted_at: '2026-09-11T08:00:00Z' },
  { id: 's2', assignment_id: 'a2', student_id: STUDENT_ID, score: 65, correct_count: 13, total_questions: 20, submitted_at: '2026-10-04T08:00:00Z' },
  { id: 's7', assignment_id: 'a7', student_id: STUDENT_ID, score: 85, correct_count: 17, total_questions: 20, submitted_at: '2026-11-12T08:00:00Z' },
  { id: 'other', assignment_id: 'a3', student_id: 'someone-else', score: 90, correct_count: 9, total_questions: 10, submitted_at: '2026-12-01T08:00:00Z' }
];
const feedback = [
  { submission_id: 's1', comment: 'Cũ', created_at: '2026-09-11T09:00:00Z' },
  { submission_id: 's1', comment: 'Làm rất cẩn thận.', created_at: '2026-09-12T09:00:00Z' }
];

test('report card uses each assignment\'s latest submission, period and target student', () => {
  const report = reportCard.buildReportCard({ classInfo, teacherName: 'Lê Thu Hà', student, assignments, submissions, feedback, period, now: NOW });
  assert.deepEqual(report.items.map((item) => item.assignment_id), ['a1', 'a2', 'a7', 'a3', 'a4']);
  const [a1, a2, a7, a3, a4] = report.items;
  assert.equal(a1.score, 10);
  assert.equal(a1.feedback, 'Làm rất cẩn thận.');
  assert.equal(a1.on_time, true);
  assert.equal(a2.on_time, false, 'submitted after the due date is late');
  assert.equal(a7.on_time, true, 'no due date counts as on time');
  assert.equal(a3.status, 'overdue');
  assert.equal(a4.status, 'pending');
  assert.equal(report.student.full_name, 'Nguyễn Minh An');
});

test('report card summary, level, distribution and timeline', () => {
  const { summary, distribution, timeline } = reportCard.buildReportCard({ classInfo, student, assignments, submissions, feedback, period, now: NOW });
  assert.deepEqual(
    { ...summary, level: summary.level.key },
    { assigned: 5, submitted: 3, on_time: 2, late: 1, overdue: 1, pending: 1, average: 8.3, highest: 10, lowest: 6.5, correct_rate: 80, level: 'complete' }
  );
  assert.deepEqual(distribution.map((bucket) => bucket.count), [1, 1, 1, 0]);
  assert.deepEqual(timeline.map((point) => point.score), [10, 6.5, 8.5]);
});

test('empty report has no average or level', () => {
  const report = reportCard.buildReportCard({ classInfo, student, assignments: [], period, now: NOW });
  assert.equal(report.summary.average, null);
  assert.equal(report.summary.level, null);
  assert.equal(report.summary.correct_rate, null);
  assert.deepEqual(report.comment, { strengths: '', improvements: '', parent_note: '', updated_at: null });
});

test('levels follow the 8.5 / 5 thresholds', () => {
  assert.equal(reportCard.levelFor(8.5).key, 'excellent');
  assert.equal(reportCard.levelFor(8.4).key, 'complete');
  assert.equal(reportCard.levelFor(5).key, 'complete');
  assert.equal(reportCard.levelFor(4.9).key, 'incomplete');
});

test('period defaults to the school year and rejects reversed ranges', () => {
  assert.deepEqual(reportCard.defaultPeriod(NOW), { from: '2026-09-01', to: '2026-12-09' });
  assert.deepEqual(reportCard.defaultPeriod(Date.parse('2027-03-15T05:00:00Z')), { from: '2026-09-01', to: '2027-03-15' });
  assert.deepEqual(reportCard.resolvePeriod('2026-10-01', 'bad', NOW), { from: '2026-10-01', to: '2026-12-09' });
  assert.deepEqual(reportCard.resolvePeriod('2026-02-30', '2026-12-01', NOW), { from: '2026-09-01', to: '2026-12-01' });
  assert.equal(reportCard.resolvePeriod('2026-12-01', '2026-11-01', NOW), null);
});

test('comment input is trimmed and length-limited', () => {
  assert.deepEqual(reportCard.normalizeCommentInput({ strengths: '  Giỏi \r\n', parent_note: null }), { strengths: 'Giỏi', improvements: '', parent_note: '' });
  assert.throws(() => reportCard.normalizeCommentInput({ strengths: 'x'.repeat(1001) }), /tối đa/);
  assert.throws(() => reportCard.normalizeCommentInput({ improvements: 5 }), /không hợp lệ/);
});

function response() {
  return {
    statusCode: 200, body: null, headers: {},
    set(name, value) { if (typeof name === 'string') this.headers[name] = value; else Object.assign(this.headers, name); return this; },
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; }
  };
}

function stubModel(t, overrides = {}) {
  const original = { ...reportCardModel };
  t.after(() => Object.assign(reportCardModel, original));
  Object.assign(reportCardModel, {
    getClass: async () => classInfo,
    loadStudentData: async () => ({ student, assignments, submissions, feedback }),
    getComment: async () => ({ strengths: 'Chăm chỉ', improvements: '', parent_note: '', updated_at: '2026-12-01T00:00:00Z' }),
    saveComment: async (classId, studentId, teacherId, comment) => ({ ...comment, updated_at: '2026-12-09T00:00:00Z' }),
    ...overrides
  });
}

const teacherReq = (extra = {}) => ({
  profile: { id: 'teacher-1', role: 'teacher', full_name: 'Lê Thu Hà' },
  user: { id: 'teacher-1' },
  accessToken: 'token',
  params: { classId: CLASS_ID, studentId: STUDENT_ID },
  query: {},
  ...extra
});

test('only the class teacher can open a report card', async (t) => {
  stubModel(t);
  const parent = response();
  await show(teacherReq({ profile: { id: 'p1', role: 'parent' } }), parent);
  assert.equal(parent.statusCode, 403);

  const otherTeacher = response();
  await show(teacherReq({ profile: { id: 'teacher-2', role: 'teacher' }, user: { id: 'teacher-2' } }), otherTeacher);
  assert.equal(otherTeacher.statusCode, 403);

  const invalid = response();
  await show(teacherReq({ params: { classId: 'nope', studentId: STUDENT_ID } }), invalid);
  assert.equal(invalid.statusCode, 400);
});

test('report card endpoint returns data and the saved comment', async (t) => {
  stubModel(t);
  const res = response();
  await show(teacherReq({ query: { from: '2026-09-01', to: '2026-12-09' } }), res);
  assert.equal(res.statusCode, 200);
  assert.equal(res.headers['Cache-Control'], 'no-store');
  assert.equal(res.body.comments_available, true);
  assert.equal(res.body.report.comment.strengths, 'Chăm chỉ');
  assert.equal(res.body.report.teacher_name, 'Lê Thu Hà');
});

test('students outside the class get 404, and a missing comments table still shows the report', async (t) => {
  stubModel(t, {
    loadStudentData: async () => ({ student: null }),
  });
  const missing = response();
  await show(teacherReq(), missing);
  assert.equal(missing.statusCode, 404);

  Object.assign(reportCardModel, {
    loadStudentData: async () => ({ student, assignments, submissions, feedback }),
    getComment: async () => { throw Object.assign(new Error('missing'), { code: 'PGRST205' }); }
  });
  const res = response();
  await show(teacherReq(), res);
  assert.equal(res.statusCode, 200);
  assert.equal(res.body.comments_available, false);
  assert.match(res.body.comments_hint, /052_report_card_comments/);
});

test('saving a comment validates input and stores it for the teacher', async (t) => {
  let saved;
  stubModel(t, { saveComment: async (...args) => { saved = args; return { ...args[3], updated_at: 'now' }; } });
  const res = response();
  await saveComment(teacherReq({ body: { strengths: ' Tốt ', improvements: 'Đọc thêm', parent_note: '' } }), res);
  assert.equal(res.statusCode, 200);
  assert.deepEqual(saved, [CLASS_ID, STUDENT_ID, 'teacher-1', { strengths: 'Tốt', improvements: 'Đọc thêm', parent_note: '' }]);

  const tooLong = response();
  await saveComment(teacherReq({ body: { strengths: 'x'.repeat(1001) } }), tooLong);
  assert.equal(tooLong.statusCode, 400);
});
