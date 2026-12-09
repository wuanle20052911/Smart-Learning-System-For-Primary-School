const ExcelJS = require('exceljs');
const { isAssignmentClosed } = require('./assignmentDeadline');

// Điểm lưu trong DB theo thang 100; file điểm tiểu học dùng thang 10, làm tròn 1 chữ số.
function toTenPointScale(score) {
  const value = Number(score);
  if (score === null || score === undefined || Number.isNaN(value)) return null;
  return Math.round(value) / 10;
}

function formatDate(value) {
  if (!value) return '';
  return new Date(value).toLocaleDateString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' });
}

function formatDateTime(value) {
  if (!value) return '';
  return new Date(value).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', hour12: false });
}

function localDateStamp(now) {
  // YYYY-MM-DD theo giờ Việt Nam.
  return new Date(now).toLocaleDateString('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' });
}

function isAssignedTo(assignment, studentId) {
  return !assignment.target_student_id || assignment.target_student_id === studentId;
}

// Lấy bài nộp mới nhất cho mỗi cặp (bài tập, học sinh).
function latestSubmissionIndex(submissions = []) {
  const index = new Map();
  submissions.forEach((submission) => {
    const key = `${submission.assignment_id}:${submission.student_id}`;
    const current = index.get(key);
    if (!current || new Date(submission.submitted_at) > new Date(current.submitted_at)) index.set(key, submission);
  });
  return index;
}

function latestFeedbackIndex(feedback = []) {
  const index = new Map();
  feedback.forEach((item) => {
    const current = index.get(item.submission_id);
    if (!current || new Date(item.created_at) > new Date(current.created_at)) index.set(item.submission_id, item);
  });
  return index;
}

function studentName(student) {
  return student.full_name?.trim() || student.email || 'Học sinh';
}

function buildClassSheet({ students, assignments, submissions, now }) {
  const latest = latestSubmissionIndex(submissions);
  const columns = ['STT', 'Họ và tên', 'Email', ...assignments.map((assignment) => assignment.title),
    'Điểm trung bình', 'Đã nộp / Được giao', 'Quá hạn chưa nộp'];
  const rows = students.map((student, position) => {
    const cells = [];
    const scores = [];
    let assigned = 0;
    let overdue = 0;
    assignments.forEach((assignment) => {
      if (!isAssignedTo(assignment, student.id)) { cells.push('—'); return; }
      assigned += 1;
      const submission = latest.get(`${assignment.id}:${student.id}`);
      if (submission) {
        const score = toTenPointScale(submission.score);
        scores.push(score);
        cells.push(score);
      } else if (isAssignmentClosed(assignment, now)) {
        overdue += 1;
        cells.push('Quá hạn');
      } else {
        cells.push('Chưa nộp');
      }
    });
    const average = scores.length ? Math.round(scores.reduce((sum, value) => sum + value, 0) / scores.length * 10) / 10 : '';
    return [position + 1, studentName(student), student.email || '', ...cells, average, `${scores.length}/${assigned}`, overdue];
  });
  return { columns, rows };
}

function buildAssignmentSheet({ students, assignment, submissions, feedback, now }) {
  const latest = latestSubmissionIndex(submissions);
  const feedbackBySubmission = latestFeedbackIndex(feedback);
  const columns = ['STT', 'Họ và tên', 'Email', 'Trạng thái', 'Điểm (thang 10)', 'Số câu đúng', 'Thời gian nộp', 'Nhận xét của giáo viên'];
  const rows = students.filter((student) => isAssignedTo(assignment, student.id)).map((student, position) => {
    const submission = latest.get(`${assignment.id}:${student.id}`);
    if (!submission) {
      const status = isAssignmentClosed(assignment, now) ? 'Quá hạn chưa nộp' : 'Chưa nộp';
      return [position + 1, studentName(student), student.email || '', status, '', '', '', ''];
    }
    return [
      position + 1,
      studentName(student),
      student.email || '',
      'Đã nộp',
      toTenPointScale(submission.score),
      `${submission.correct_count ?? 0}/${submission.total_questions ?? 0}`,
      formatDateTime(submission.submitted_at),
      feedbackBySubmission.get(submission.id)?.comment || ''
    ];
  });
  return { columns, rows };
}

/**
 * Dựng bảng điểm từ dữ liệu đã được kiểm tra quyền.
 * Nếu có `assignment` thì xuất chi tiết một bài, ngược lại xuất tổng hợp mọi bài của lớp.
 */
function buildGradeSheet({ classInfo, teacherName, students = [], assignments = [], assignment = null, submissions = [], feedback = [], now = Date.now() }) {
  const table = assignment
    ? buildAssignmentSheet({ students, assignment, submissions, feedback, now })
    : buildClassSheet({ students, assignments, submissions, now });
  const meta = [
    ['Lớp', `${classInfo.name}${classInfo.grade ? ` · ${classInfo.grade}` : ''}`],
    ['Giáo viên', teacherName || ''],
    [assignment ? 'Bài tập' : 'Phạm vi', assignment ? assignment.title : `Tất cả bài tập đã giao (${assignments.length} bài)`],
    ...(assignment?.due_at ? [['Hạn nộp', formatDateTime(assignment.due_at)]] : []),
    ['Ngày xuất', formatDate(now)],
    ['Thang điểm', '10']
  ];
  return {
    title: assignment ? `Bảng điểm: ${assignment.title}` : `Bảng điểm lớp ${classInfo.name}`,
    meta,
    ...table
  };
}

function slugify(value) {
  return String(value || '')
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/đ/g, 'd').replace(/Đ/g, 'D')
    .replace(/[^A-Za-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60) || 'file';
}

function safeUnicodeName(value) {
  return String(value || '').replace(/[\\/:*?"<>|\u0000-\u001f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80);
}

// Trả về tên file có dấu (cho filename*) và bản ASCII dự phòng.
function buildExportFileName({ className, assignmentTitle, now = Date.now() }) {
  const date = localDateStamp(now);
  const scope = assignmentTitle || 'Tất cả bài tập';
  return {
    unicode: `Bảng điểm - ${safeUnicodeName(className)} - ${safeUnicodeName(scope)} - ${date}.xlsx`,
    ascii: `Diem_${slugify(className)}_${slugify(assignmentTitle || 'Tat-ca-bai')}_${date}.xlsx`
  };
}

function contentDisposition(fileName) {
  return `attachment; filename="${fileName.ascii}"; filename*=UTF-8''${encodeURIComponent(fileName.unicode)}`;
}

async function writeGradeWorkbook(sheet) {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'SmartLearning';
  workbook.created = new Date();
  const worksheet = workbook.addWorksheet('Bảng điểm', { views: [{ state: 'frozen', ySplit: sheet.meta.length + 3 }] });

  worksheet.addRow([sheet.title]).font = { bold: true, size: 14 };
  sheet.meta.forEach(([label, value]) => {
    const row = worksheet.addRow([label, value]);
    row.getCell(1).font = { bold: true };
  });
  worksheet.addRow([]);
  const header = worksheet.addRow(sheet.columns);
  header.font = { bold: true, color: { argb: 'FFFFFFFF' } };
  header.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
  header.eachCell((cell) => {
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF2F6FDE' } };
    cell.border = { top: { style: 'thin' }, bottom: { style: 'thin' }, left: { style: 'thin' }, right: { style: 'thin' } };
  });
  sheet.rows.forEach((values) => {
    const row = worksheet.addRow(values);
    row.eachCell({ includeEmpty: true }, (cell) => {
      cell.border = { top: { style: 'thin' }, bottom: { style: 'thin' }, left: { style: 'thin' }, right: { style: 'thin' } };
      if (typeof cell.value === 'number') cell.numFmt = Number.isInteger(cell.value) ? '0' : '0.0';
    });
  });
  sheet.columns.forEach((name, index) => {
    const column = worksheet.getColumn(index + 1);
    const longest = Math.max(String(name).length, ...sheet.rows.map((row) => String(row[index] ?? '').length));
    column.width = index === 0 ? 6 : Math.min(Math.max(longest + 2, 10), 45);
  });
  worksheet.getColumn(2).width = Math.max(worksheet.getColumn(2).width, 16);
  return Buffer.from(await workbook.xlsx.writeBuffer());
}

module.exports = {
  toTenPointScale,
  buildGradeSheet,
  buildExportFileName,
  contentDisposition,
  writeGradeWorkbook,
  slugify
};
