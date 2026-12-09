const { toTenPointScale } = require('./gradeExport');
const { isAssignmentClosed } = require('./assignmentDeadline');

const VN_OFFSET = '+07:00';
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const COMMENT_FIELDS = ['strengths', 'improvements', 'parent_note'];
const COMMENT_MAX_LENGTH = 1000;

// Ngưỡng mức đạt theo điểm trung bình các bài luyện tập (thang 10).
const LEVELS = [
  { min: 8.5, key: 'excellent', label: 'Hoàn thành tốt' },
  { min: 5, key: 'complete', label: 'Hoàn thành' },
  { min: 0, key: 'incomplete', label: 'Chưa hoàn thành' }
];

const BUCKETS = [
  { key: '9-10', label: '9 – 10', min: 9, max: Infinity },
  { key: '8-9', label: '8 – 8,5', min: 8, max: 9 },
  { key: '6.5-8', label: '6,5 – 7,5', min: 6.5, max: 8 },
  { key: 'below', label: 'Dưới 6,5', min: -Infinity, max: 6.5 }
];

function isValidDate(value) {
  if (typeof value !== 'string' || !DATE_PATTERN.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function vnDate(value) {
  return new Date(value).toLocaleDateString('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' });
}

// Mặc định: từ 01/09 của năm học hiện tại đến hôm nay (giờ Việt Nam).
function defaultPeriod(now = Date.now()) {
  const today = vnDate(now);
  const [year, month] = today.split('-').map(Number);
  const startYear = month >= 9 ? year : year - 1;
  return { from: `${startYear}-09-01`, to: today };
}

function resolvePeriod(from, to, now = Date.now()) {
  const fallback = defaultPeriod(now);
  const period = { from: isValidDate(from) ? from : fallback.from, to: isValidDate(to) ? to : fallback.to };
  if (period.from > period.to) return null;
  return period;
}

function periodRange(period) {
  return {
    start: Date.parse(`${period.from}T00:00:00.000${VN_OFFSET}`),
    end: Date.parse(`${period.to}T23:59:59.999${VN_OFFSET}`)
  };
}

const round1 = (value) => Math.round(value * 10) / 10;

function levelFor(average) {
  if (average === null) return null;
  const level = LEVELS.find((item) => average >= item.min);
  return { key: level.key, label: level.label };
}

function latestBy(rows, keyOf, dateField) {
  const index = new Map();
  rows.forEach((row) => {
    const key = keyOf(row);
    const current = index.get(key);
    if (!current || new Date(row[dateField]) > new Date(current[dateField])) index.set(key, row);
  });
  return index;
}

/**
 * Dựng dữ liệu phiếu điểm của một học sinh từ bài tập, bài nộp và nhận xét đã kiểm tra quyền.
 * Chỉ tính các bài giao cho học sinh này có hạn nộp (hoặc ngày giao nếu không có hạn) nằm trong kỳ.
 */
function buildReportCard({ classInfo, teacherName, student, assignments = [], submissions = [], feedback = [], comment = null, period, now = Date.now() }) {
  const { start, end } = periodRange(period);
  const latestSubmission = latestBy(submissions.filter((item) => item.student_id === student.id), (item) => item.assignment_id, 'submitted_at');
  const latestFeedback = latestBy(feedback, (item) => item.submission_id, 'created_at');

  const items = assignments
    .filter((assignment) => !assignment.target_student_id || assignment.target_student_id === student.id)
    .map((assignment) => ({ assignment, date: Date.parse(assignment.due_at || assignment.created_at) }))
    .filter(({ date }) => date >= start && date <= end)
    .sort((left, right) => left.date - right.date)
    .map(({ assignment }) => {
      const submission = latestSubmission.get(assignment.id);
      const status = submission ? 'submitted' : isAssignmentClosed(assignment, now) ? 'overdue' : 'pending';
      return {
        assignment_id: assignment.id,
        title: assignment.title,
        due_at: assignment.due_at || null,
        status,
        submitted_at: submission?.submitted_at || null,
        on_time: submission ? !assignment.due_at || new Date(submission.submitted_at) <= new Date(assignment.due_at) : null,
        score: submission ? toTenPointScale(submission.score) : null,
        correct_count: submission ? submission.correct_count ?? 0 : null,
        total_questions: submission ? submission.total_questions ?? 0 : null,
        feedback: submission ? latestFeedback.get(submission.id)?.comment || '' : ''
      };
    });

  const submitted = items.filter((item) => item.status === 'submitted' && item.score !== null);
  const scores = submitted.map((item) => item.score);
  const average = scores.length ? round1(scores.reduce((sum, value) => sum + value, 0) / scores.length) : null;
  const correct = submitted.reduce((sum, item) => sum + item.correct_count, 0);
  const questions = submitted.reduce((sum, item) => sum + item.total_questions, 0);

  return {
    class: { id: classInfo.id, name: classInfo.name, grade: classInfo.grade || '' },
    teacher_name: teacherName || '',
    student: { id: student.id, full_name: student.full_name?.trim() || student.email || 'Học sinh', email: student.email || '', avatar_url: student.avatar_url || null },
    period,
    generated_at: new Date(now).toISOString(),
    summary: {
      assigned: items.length,
      submitted: submitted.length,
      on_time: submitted.filter((item) => item.on_time).length,
      late: submitted.filter((item) => !item.on_time).length,
      overdue: items.filter((item) => item.status === 'overdue').length,
      pending: items.filter((item) => item.status === 'pending').length,
      average,
      highest: scores.length ? Math.max(...scores) : null,
      lowest: scores.length ? Math.min(...scores) : null,
      correct_rate: questions ? Math.round((correct / questions) * 100) : null,
      level: levelFor(average)
    },
    distribution: BUCKETS.map((bucket) => ({
      key: bucket.key,
      label: bucket.label,
      count: scores.filter((score) => score >= bucket.min && score < bucket.max).length
    })),
    timeline: [...submitted]
      .sort((left, right) => new Date(left.submitted_at) - new Date(right.submitted_at))
      .map((item) => ({ assignment_id: item.assignment_id, title: item.title, submitted_at: item.submitted_at, score: item.score })),
    items,
    comment: normalizeStoredComment(comment)
  };
}

function normalizeStoredComment(comment) {
  if (!comment) return { strengths: '', improvements: '', parent_note: '', updated_at: null };
  return {
    strengths: comment.strengths || '',
    improvements: comment.improvements || '',
    parent_note: comment.parent_note || '',
    updated_at: comment.updated_at || null
  };
}

// Kiểm tra nội dung nhận xét giáo viên gửi lên.
function normalizeCommentInput(body = {}) {
  const comment = {};
  for (const field of COMMENT_FIELDS) {
    const value = body[field];
    if (value !== undefined && value !== null && typeof value !== 'string') {
      throw Object.assign(new Error('Nhận xét không hợp lệ.'), { code: 'INVALID_COMMENT' });
    }
    const text = (value || '').replace(/\r\n/g, '\n').trim();
    if (text.length > COMMENT_MAX_LENGTH) {
      throw Object.assign(new Error(`Mỗi mục nhận xét tối đa ${COMMENT_MAX_LENGTH} ký tự.`), { code: 'INVALID_COMMENT' });
    }
    comment[field] = text;
  }
  return comment;
}

module.exports = { buildReportCard, resolvePeriod, defaultPeriod, normalizeCommentInput, levelFor, COMMENT_MAX_LENGTH };
