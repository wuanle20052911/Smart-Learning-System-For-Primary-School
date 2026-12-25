const assignmentModel = require('../models/assignmentModel');
const submissionModel = require('../models/submissionModel');
const { isAssignmentClosed } = require('../services/assignmentDeadline');
const { isCorrect } = require('../services/answerReview');
const gradeExportModel = require('../models/gradeExportModel');
const gradeExport = require('../services/gradeExport');
const avatarModel = require('../models/avatarModel');
const { buildIdempotencyKey } = require('../services/rewardService');
const { publicErrorMessage } = require('../services/publicError');

async function create(req, res) {
  try {
    const assignment = await assignmentModel.getWithQuestions(req.accessToken, req.body?.assignment_id);
    if (isAssignmentClosed(assignment)) {
      const error = new Error('Bài tập đã hết hạn và không nhận bài nộp nữa.');
      error.code = 'ASSIGNMENT_CLOSED';
      throw error;
    }
    const answers = Array.isArray(req.body?.answers) ? req.body.answers : [];
    const correctCount = assignment.questions.reduce((count, question, index) => count + (isCorrect(question, answers[index]) ? 1 : 0), 0);
    const totalQuestions = assignment.questions.length;
    const score = Math.round((correctCount / totalQuestions) * 10000) / 100;
    const submission = await submissionModel.create(req.accessToken, req.user.id, assignment.id, answers, {
      score, correct_count: correctCount, total_questions: totalQuestions
    });
    const rewards = [];
    if (req.profile?.role === 'student') {
      const completeReward = await avatarModel.awardCoins({
        studentId: req.user.id,
        ruleKey: 'assignment_complete',
        idempotencyKey: buildIdempotencyKey('assignment_complete', req.user.id, assignment.id),
        referenceId: assignment.id,
        description: `Hoàn thành bài tập: ${assignment.title || 'Bài tập'}`
      }).catch(() => null);
      if (completeReward?.awarded) rewards.push(completeReward);
      if (score >= 80) {
        const highScoreReward = await avatarModel.awardCoins({
          studentId: req.user.id,
          ruleKey: 'high_score',
          idempotencyKey: buildIdempotencyKey('high_score_assignment', req.user.id, assignment.id),
          referenceId: assignment.id,
          description: `Đạt điểm cao (${score}/100) bài tập: ${assignment.title || 'Bài tập'}`
        }).catch(() => null);
        if (highScoreReward?.awarded) rewards.push(highScoreReward);
      }
    }
    return res.status(201).json({ submission, score, correctCount, totalQuestions, ...(rewards.length ? { rewards } : {}) });
  } catch (error) {
    console.error('Could not submit assignment:', error);
    const status = ['ALREADY_SUBMITTED', 'ASSIGNMENT_CLOSED'].includes(error.code) ? 409 : 400;
    return res.status(status).json({ error: publicErrorMessage(error, 'Không thể nộp bài tập.') });
  }
}

async function listForStudent(req, res) {
  try { return res.json({ submissions: await submissionModel.listForStudent(req.accessToken, req.user.id) }); }
  catch (error) { console.error(error); return res.status(500).json({ error: 'Không thể tải lịch sử bài tập.' }); }
}

async function listForTeacher(req, res) {
  try { return res.json({ submissions: await submissionModel.listForTeacher(req.accessToken, req.user.id) }); }
  catch (error) { console.error(error); return res.status(500).json({ error: 'Không thể tải kết quả bài tập.' }); }
}

async function getForTeacher(req, res) {
  try { return res.json({ submission: await submissionModel.getForTeacher(req.accessToken, req.user.id, req.params.id) }); }
  catch (error) { console.error('Could not load teacher submission:', error); return res.status(404).json({ error: 'Không tìm thấy bài nộp hoặc bạn không có quyền xem.' }); }
}

async function addFeedback(req, res) {
  const comment = typeof req.body?.comment === 'string' ? req.body.comment.trim() : '';
  if (!comment) return res.status(400).json({ error: 'Nhận xét không được để trống.' });
  try {
    return res.status(201).json({
      feedback: await submissionModel.addFeedback(req.accessToken, req.user.id, req.params.id, comment)
    });
  } catch (error) {
    console.error('Could not create feedback:', error);
    return res.status(400).json({ error: publicErrorMessage(error, 'Không thể lưu nhận xét.') });
  }
}

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Chỉ giáo viên phụ trách (người tạo hoặc giáo viên được phân công) mới được xuất điểm của lớp.
function canExportClass(profile, classRow) {
  if (profile?.role !== 'teacher' || !classRow) return false;
  return classRow.created_by === profile.id || classRow.assigned_teacher_id === profile.id;
}

async function exportGrades(req, res) {
  const classId = typeof req.query?.class_id === 'string' ? req.query.class_id : '';
  const assignmentId = typeof req.query?.assignment_id === 'string' && req.query.assignment_id ? req.query.assignment_id : null;
  if (req.profile?.role !== 'teacher') {
    return res.status(403).json({ error: 'Chỉ giáo viên phụ trách lớp mới được xuất file điểm.' });
  }
  if (!UUID_PATTERN.test(classId) || (assignmentId && !UUID_PATTERN.test(assignmentId))) {
    return res.status(400).json({ error: 'Hãy chọn lớp (và bài tập) hợp lệ để xuất điểm.' });
  }
  try {
    const classRow = await gradeExportModel.getClass(req.accessToken, classId);
    if (!canExportClass(req.profile, classRow)) {
      return res.status(403).json({ error: 'Bạn không có quyền xuất điểm của lớp này.' });
    }
    const data = await gradeExportModel.loadExportData(req.accessToken, req.user.id, classId, assignmentId);
    const assignment = assignmentId ? data.assignments[0] : null;
    if (assignmentId && !assignment) {
      return res.status(404).json({ error: 'Không tìm thấy bài tập đã giao cho lớp này.' });
    }
    const now = Date.now();
    const sheet = gradeExport.buildGradeSheet({
      classInfo: classRow,
      teacherName: req.profile.full_name || req.profile.email,
      students: data.students,
      assignments: data.assignments,
      assignment,
      submissions: data.submissions,
      feedback: data.feedback,
      now
    });
    const buffer = await gradeExport.writeGradeWorkbook(sheet);
    const fileName = gradeExport.buildExportFileName({ className: classRow.name, assignmentTitle: assignment?.title, now });
    res.set({
      'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': gradeExport.contentDisposition(fileName),
      'Cache-Control': 'no-store'
    });
    return res.send(buffer);
  } catch (error) {
    console.error('Could not export grades:', error);
    return res.status(500).json({ error: 'Không thể xuất file điểm.' });
  }
}

module.exports = { create, listForStudent, listForTeacher, getForTeacher, addFeedback, exportGrades, canExportClass };
