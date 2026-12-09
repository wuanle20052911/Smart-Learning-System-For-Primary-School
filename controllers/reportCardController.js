const reportCardModel = require('../models/reportCardModel');
const reportCard = require('../services/reportCard');
const { canExportClass } = require('./submissionController');

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const MISSING_TABLE_CODES = ['42P01', 'PGRST205'];
const MIGRATION_HINT = 'Quản trị viên cần chạy migration supabase/052_report_card_comments.sql để lưu nhận xét phiếu điểm.';

// Chỉ giáo viên phụ trách lớp (người tạo hoặc được phân công) mới xem và nhận xét phiếu điểm.
async function authorize(req, res) {
  const { classId, studentId } = req.params;
  if (req.profile?.role !== 'teacher') {
    res.status(403).json({ error: 'Chỉ giáo viên phụ trách lớp mới xem được phiếu điểm.' });
    return null;
  }
  if (!UUID_PATTERN.test(classId) || !UUID_PATTERN.test(studentId)) {
    res.status(400).json({ error: 'Lớp hoặc học sinh không hợp lệ.' });
    return null;
  }
  const classRow = await reportCardModel.getClass(req.accessToken, classId);
  if (!canExportClass(req.profile, classRow)) {
    res.status(403).json({ error: 'Bạn không phụ trách lớp này.' });
    return null;
  }
  return classRow;
}

async function show(req, res) {
  res.set('Cache-Control', 'no-store');
  try {
    const classRow = await authorize(req, res);
    if (!classRow) return undefined;
    const period = reportCard.resolvePeriod(req.query.from, req.query.to);
    if (!period) return res.status(400).json({ error: 'Ngày bắt đầu phải trước ngày kết thúc.' });

    const data = await reportCardModel.loadStudentData(req.accessToken, req.user.id, classRow.id, req.params.studentId);
    if (!data.student) return res.status(404).json({ error: 'Học sinh không thuộc lớp này.' });

    let comment = null;
    let commentsAvailable = true;
    try {
      comment = await reportCardModel.getComment(classRow.id, data.student.id, req.user.id);
    } catch (error) {
      if (!MISSING_TABLE_CODES.includes(error.code)) throw error;
      commentsAvailable = false;
    }

    const report = reportCard.buildReportCard({
      classInfo: classRow,
      teacherName: req.profile.full_name || req.profile.email,
      student: data.student,
      assignments: data.assignments,
      submissions: data.submissions,
      feedback: data.feedback,
      comment,
      period
    });
    return res.json({ report, comments_available: commentsAvailable, comments_hint: commentsAvailable ? null : MIGRATION_HINT });
  } catch (error) {
    console.error('Could not build report card:', error);
    return res.status(500).json({ error: 'Không thể tải phiếu điểm.' });
  }
}

async function saveComment(req, res) {
  try {
    const classRow = await authorize(req, res);
    if (!classRow) return undefined;
    const comment = reportCard.normalizeCommentInput(req.body);
    const data = await reportCardModel.loadStudentData(req.accessToken, req.user.id, classRow.id, req.params.studentId);
    if (!data.student) return res.status(404).json({ error: 'Học sinh không thuộc lớp này.' });
    const saved = await reportCardModel.saveComment(classRow.id, data.student.id, req.user.id, comment);
    return res.json({ comment: saved });
  } catch (error) {
    if (error.code === 'INVALID_COMMENT') return res.status(400).json({ error: error.message });
    if (MISSING_TABLE_CODES.includes(error.code)) return res.status(503).json({ error: MIGRATION_HINT });
    console.error('Could not save report card comment:', error);
    return res.status(500).json({ error: 'Không thể lưu nhận xét.' });
  }
}

module.exports = { show, saveComment };
