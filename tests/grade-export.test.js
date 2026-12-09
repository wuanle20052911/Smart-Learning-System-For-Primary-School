const test = require('node:test');
const assert = require('node:assert/strict');
const ExcelJS = require('exceljs');

const gradeExport = require('../services/gradeExport');
const gradeExportModel = require('../models/gradeExportModel');
const { exportGrades, canExportClass } = require('../controllers/submissionController');

const CLASS_ID = '11111111-1111-4111-8111-111111111111';
const A1 = '22222222-2222-4222-8222-222222222221';
const A2 = '22222222-2222-4222-8222-222222222222';
const A3 = '22222222-2222-4222-8222-222222222223';
const NOW = Date.parse('2026-12-02T03:00:00Z');

const classRow = { id: CLASS_ID, name: 'Lớp 4A', grade: 'Khối 4', created_by: 'admin-1', assigned_teacher_id: 'teacher-1' };
const students = [
  { id: 's1', full_name: 'Nguyễn Văn An', email: 'an@example.com' },
  { id: 's2', full_name: 'Trần Thị Bích', email: 'bich@example.com' }
];
const assignments = [
  { id: A1, title: 'Phân số', due_at: '2026-11-30T10:00:00Z', target_student_id: null },
  { id: A2, title: 'Đo lường', due_at: '2026-12-20T10:00:00Z', target_student_id: null },
  { id: A3, title: 'Ôn tập riêng', due_at: null, target_student_id: 's2' }
];
const submissions = [
  { id: 'sub1', assignment_id: A1, student_id: 's1', score: 85, correct_count: 17, total_questions: 20, submitted_at: '2026-11-29T08:00:00Z' },
  { id: 'sub2', assignment_id: A2, student_id: 's1', score: 70, correct_count: 7, total_questions: 10, submitted_at: '2026-12-01T08:00:00Z' },
  { id: 'sub3', assignment_id: A3, student_id: 's2', score: 100, correct_count: 5, total_questions: 5, submitted_at: '2026-12-01T09:00:00Z' }
];

test('toTenPointScale converts percentage scores to a 10-point scale', () => {
  assert.equal(gradeExport.toTenPointScale(85), 8.5);
  assert.equal(gradeExport.toTenPointScale(66.67), 6.7);
  assert.equal(gradeExport.toTenPointScale(null), null);
});

test('buildGradeSheet summarises every assignment of the class per student', () => {
  const sheet = gradeExport.buildGradeSheet({ classInfo: classRow, teacherName: 'Cô Hoa', students, assignments, submissions, now: NOW });
  assert.deepEqual(sheet.columns, ['STT', 'Họ và tên', 'Email', 'Phân số', 'Đo lường', 'Ôn tập riêng', 'Điểm trung bình', 'Đã nộp / Được giao', 'Quá hạn chưa nộp']);
  assert.deepEqual(sheet.rows[0], [1, 'Nguyễn Văn An', 'an@example.com', 8.5, 7, '—', 7.8, '2/2', 0]);
  assert.deepEqual(sheet.rows[1], [2, 'Trần Thị Bích', 'bich@example.com', 'Quá hạn', 'Chưa nộp', 10, 10, '1/3', 1]);
  assert.ok(sheet.meta.some(([label, value]) => label === 'Lớp' && value === 'Lớp 4A · Khối 4'));
});

test('buildGradeSheet details one assignment with status and latest feedback', () => {
  const sheet = gradeExport.buildGradeSheet({
    classInfo: classRow,
    students,
    assignment: assignments[0],
    submissions: submissions.filter((item) => item.assignment_id === A1),
    feedback: [
      { submission_id: 'sub1', comment: 'Cũ', created_at: '2026-11-29T09:00:00Z' },
      { submission_id: 'sub1', comment: 'Làm tốt lắm!', created_at: '2026-11-30T09:00:00Z' }
    ],
    now: NOW
  });
  assert.equal(sheet.rows[0][3], 'Đã nộp');
  assert.equal(sheet.rows[0][4], 8.5);
  assert.equal(sheet.rows[0][5], '17/20');
  assert.equal(sheet.rows[0][7], 'Làm tốt lắm!');
  assert.equal(sheet.rows[1][3], 'Quá hạn chưa nộp');
});

test('buildExportFileName keeps Vietnamese and provides an ASCII fallback', () => {
  const name = gradeExport.buildExportFileName({ className: 'Lớp 4A', assignmentTitle: 'Phân số: ôn tập', now: NOW });
  assert.equal(name.unicode, 'Bảng điểm - Lớp 4A - Phân số ôn tập - 2026-12-02.xlsx');
  assert.equal(name.ascii, 'Diem_Lop-4A_Phan-so-on-tap_2026-12-02.xlsx');
  const all = gradeExport.buildExportFileName({ className: 'Lớp 4A', now: NOW });
  assert.equal(all.ascii, 'Diem_Lop-4A_Tat-ca-bai_2026-12-02.xlsx');
  assert.match(gradeExport.contentDisposition(name), /filename\*=UTF-8''B%E1%BA%A3ng/);
});

test('writeGradeWorkbook produces an xlsx that reads back with Vietnamese text', async () => {
  const sheet = gradeExport.buildGradeSheet({ classInfo: classRow, teacherName: 'Cô Hoa', students, assignments, submissions, now: NOW });
  const buffer = await gradeExport.writeGradeWorkbook(sheet);
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(buffer);
  const worksheet = workbook.getWorksheet('Bảng điểm');
  const values = [];
  worksheet.eachRow((row) => values.push(row.values.slice(1)));
  assert.ok(values.some((row) => row.includes('Nguyễn Văn An') && row.includes(8.5)));
  assert.ok(values.some((row) => row.includes('Trần Thị Bích')));
});

test('canExportClass allows only the class teacher', () => {
  assert.equal(canExportClass({ id: 'teacher-1', role: 'teacher' }, classRow), true);
  assert.equal(canExportClass({ id: 'admin-1', role: 'teacher' }, classRow), true);
  assert.equal(canExportClass({ id: 'teacher-2', role: 'teacher' }, classRow), false);
  assert.equal(canExportClass({ id: 'teacher-1', role: 'admin' }, classRow), false);
  assert.equal(canExportClass({ id: 'teacher-1', role: 'teacher' }, null), false);
});

function mockResponse() {
  return {
    statusCode: 200, headers: {}, body: null,
    status(code) { this.statusCode = code; return this; },
    json(payload) { this.body = payload; return this; },
    set(headers) { Object.assign(this.headers, headers); return this; },
    send(payload) { this.body = payload; return this; }
  };
}

function withModel(overrides, fn) {
  const original = { ...gradeExportModel };
  Object.assign(gradeExportModel, overrides);
  return Promise.resolve(fn()).finally(() => Object.assign(gradeExportModel, original));
}

test('exportGrades rejects users who are not the teacher of the class', async () => {
  let loaded = false;
  await withModel({
    getClass: async () => classRow,
    loadExportData: async () => { loaded = true; return {}; }
  }, async () => {
    const other = mockResponse();
    await exportGrades({ query: { class_id: CLASS_ID }, profile: { id: 'teacher-2', role: 'teacher' }, user: { id: 'teacher-2' } }, other);
    assert.equal(other.statusCode, 403);

    const student = mockResponse();
    await exportGrades({ query: { class_id: CLASS_ID }, profile: { id: 's1', role: 'student' }, user: { id: 's1' } }, student);
    assert.equal(student.statusCode, 403);

    const admin = mockResponse();
    await exportGrades({ query: { class_id: CLASS_ID }, profile: { id: 'admin-1', role: 'admin' }, user: { id: 'admin-1' } }, admin);
    assert.equal(admin.statusCode, 403);

    const missingClass = mockResponse();
    await withModel({ getClass: async () => null }, () => exportGrades({ query: { class_id: CLASS_ID }, profile: { id: 'teacher-1', role: 'teacher' }, user: { id: 'teacher-1' } }, missingClass));
    assert.equal(missingClass.statusCode, 403);
  });
  assert.equal(loaded, false);
});

test('exportGrades validates ids and unknown assignments', async () => {
  const bad = mockResponse();
  await exportGrades({ query: { class_id: 'x;drop' }, profile: { id: 'teacher-1', role: 'teacher' }, user: { id: 'teacher-1' } }, bad);
  assert.equal(bad.statusCode, 400);

  await withModel({
    getClass: async () => classRow,
    loadExportData: async () => ({ assignments: [], students, submissions: [], feedback: [] })
  }, async () => {
    const res = mockResponse();
    await exportGrades({ query: { class_id: CLASS_ID, assignment_id: A1 }, profile: { id: 'teacher-1', role: 'teacher' }, user: { id: 'teacher-1' } }, res);
    assert.equal(res.statusCode, 404);
  });
});

test('exportGrades returns an xlsx attachment for the class teacher', async () => {
  let loadArgs;
  await withModel({
    getClass: async () => classRow,
    loadExportData: async (...args) => { loadArgs = args; return { assignments, students, submissions, feedback: [] }; }
  }, async () => {
    const res = mockResponse();
    await exportGrades({ accessToken: 'token', query: { class_id: CLASS_ID }, profile: { id: 'teacher-1', role: 'teacher', full_name: 'Cô Hoa' }, user: { id: 'teacher-1' } }, res);
    assert.equal(res.statusCode, 200);
    assert.equal(res.headers['Content-Type'], 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    assert.match(res.headers['Content-Disposition'], /^attachment; filename="Diem_Lop-4A_Tat-ca-bai_\d{4}-\d{2}-\d{2}\.xlsx"/);
    assert.ok(Buffer.isBuffer(res.body) && res.body.length > 0);
  });
  assert.deepEqual(loadArgs, ['token', 'teacher-1', CLASS_ID, null]);
});
