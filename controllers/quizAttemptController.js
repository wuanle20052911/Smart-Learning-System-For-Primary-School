const quizAttemptModel = require('../models/quizAttemptModel');
const assignmentModel = require('../models/assignmentModel');
const submissionModel = require('../models/submissionModel');
const lessonModel = require('../models/lessonModel');
const catalogModel = require('../models/catalogModel');
const riskAlertModel = require('../models/riskAlertModel');
const { buildStudyPlan } = require('../services/studyPlan');
const { classifyStudyIntent } = require('../services/studyIntent');
const { getAIFeaturesEnabled } = require('../services/aiFeatureSettings');
const { VERSION: STUDY_PLAN_PROMPT_VERSION, narrateStudyPlan } = require('../services/studyPlanNarration');
const { recordAIUsage } = require('../services/aiUsage');
const { buildTeacherRiskStudents } = require('../services/riskAssessment');
const learningActivityModel = require('../models/learningActivityModel');
const { getSchoolBreaks } = require('../services/schoolBreaks');
const avatarModel = require('../models/avatarModel');
const { buildIdempotencyKey } = require('../services/rewardService');
const { publicErrorMessage } = require('../services/publicError');

function normalizeAttempt(body = {}) {
  const score = Number(body.score);
  const total = Number(body.total);
  const questions = Array.isArray(body.questions) ? body.questions : [];
  const incorrectAnswers = Array.isArray(body.incorrect_answers) ? body.incorrect_answers : [];
  const attempt = {
    lesson_id: typeof body.lesson_id === 'string' && body.lesson_id ? body.lesson_id : null,
    title: typeof body.title === 'string' ? body.title.trim().slice(0, 120) : '',
    grade: typeof body.grade === 'string' && body.grade.trim() ? body.grade.trim().slice(0, 80) : 'Tiểu học',
    chapter: typeof body.chapter === 'string' && body.chapter.trim() ? body.chapter.trim().slice(0, 120) : 'Luyện tập nhanh',
    score,
    total,
    questions,
    incorrect_answers: incorrectAnswers
  };

  if (!attempt.title || !Number.isInteger(score) || !Number.isInteger(total) || total <= 0 || score < 0 || score > total
    || questions.length !== total || incorrectAnswers.length !== total - score) {
    throw new Error('Kết quả bài làm không hợp lệ.');
  }
  return attempt;
}

function teacherOnly(req, res, next) {
  if (!['teacher', 'admin'].includes(req.profile?.role)) {
    return res.status(403).json({ error: 'Chỉ giáo viên mới có quyền xem kết quả học sinh.' });
  }
  return next();
}

async function create(req, res) {
  try {
    const normalized = normalizeAttempt(req.body);
    const attempt = await quizAttemptModel.create(
      req.accessToken,
      req.user.id,
      req.profile,
      normalized
    );
    const rewards = [];
    if (req.profile?.role === 'student' && normalized.total > 0 && (normalized.score / normalized.total) >= 0.8) {
      const refId = normalized.lesson_id || attempt?.id || normalized.title;
      const highScoreReward = await avatarModel.awardCoins({
        studentId: req.user.id,
        ruleKey: 'high_score',
        idempotencyKey: buildIdempotencyKey('high_score_quiz', req.user.id, refId),
        referenceId: String(refId),
        description: `Đạt điểm cao bài luyện tập: ${normalized.title}`
      }).catch(() => null);
      if (highScoreReward?.awarded) rewards.push(highScoreReward);
    }
    return res.status(201).json({
      attempt,
      ...(rewards.length ? { rewards } : {})
    });
  } catch (error) {
    console.error('Could not save quiz attempt:', error);
    return res.status(400).json({ error: publicErrorMessage(error, 'Không thể lưu kết quả bài làm.') });
  }
}

async function listMine(req, res) {
  try {
    return res.json({ attempts: await quizAttemptModel.listForStudent(req.accessToken, req.user.id) });
  } catch (error) {
    console.error('Could not list student quiz attempts:', error);
    return res.status(500).json({ error: 'Không thể tải lịch sử làm bài.' });
  }
}

async function studyPlan(req, res) {
  if (req.profile?.role !== 'student') {
    return res.status(403).json({ error: 'Gợi ý học tập chỉ dành cho học sinh.' });
  }
  const completedLessonIds = req.body?.completedLessonIds;
  const question = typeof req.body?.question === 'string' ? req.body.question.trim() : '';
  const requestedIntent = req.body?.intent;
  if (question.length > 1000) {
    return res.status(413).json({ error: 'Câu hỏi quá dài.' });
  }
  if (requestedIntent !== undefined && !['recommendation', 'assignments'].includes(requestedIntent)) {
    return res.status(400).json({ error: 'Loại gợi ý học tập không hợp lệ.' });
  }
  if (!question && !requestedIntent) {
    return res.status(400).json({ error: 'Hãy nhập câu hỏi để trợ lý phân loại.' });
  }
  if (completedLessonIds !== undefined
    && (!Array.isArray(completedLessonIds) || completedLessonIds.length > 200
      || completedLessonIds.some((id) => typeof id !== 'string'))) {
    return res.status(400).json({ error: 'Danh sách bài học đã hoàn thành không hợp lệ.' });
  }
  try {
    const aiEnabled = await getAIFeaturesEnabled();
    const classification = requestedIntent
      ? { intent: requestedIntent, source: 'explicit' }
      : await classifyStudyIntent(question, { allowModel: aiEnabled });
    if (classification.intent === 'other') {
      return res.json({ intent: 'other', classificationSource: classification.source });
    }
    const [lessons, assignments, submissions, attempts] = await Promise.all([
      lessonModel.listPublished(req.accessToken),
      assignmentModel.listForStudent(req.accessToken, req.user.id),
      submissionModel.listForStudent(req.accessToken, req.user.id),
      quizAttemptModel.listForStudent(req.accessToken, req.user.id)
    ]);
    const plan = buildStudyPlan({
      lessons,
      assignments,
      submissions,
      attempts,
      completedLessonIds: completedLessonIds || [],
      intent: classification.intent
    });
    let assistantMessage;
    if (aiEnabled) {
      const narration = await narrateStudyPlan(plan);
      assistantMessage = narration.message || undefined;
      await recordAIUsage({
        userId: req.user.id,
        feature: 'study-plan',
        promptVersion: STUDY_PLAN_PROMPT_VERSION,
        model: narration.model,
        promptTokens: narration.promptTokens,
        completionTokens: narration.completionTokens,
        latencyMs: narration.latencyMs,
        tools: ['study-plan-rules', 'study-plan-narration'],
        statusCode: narration.statusCode
      });
    }
    return res.json({
      intent: classification.intent,
      classificationSource: classification.source,
      plan,
      ...(assistantMessage ? { assistantMessage } : {})
    });
  } catch (error) {
    console.error('Could not build student study plan:', error);
    return res.status(500).json({ error: 'Không thể tạo gợi ý học tập lúc này.' });
  }
}

async function listForTeacher(req, res) {
  try {
    return res.json({ attempts: await quizAttemptModel.listForTeacher(req.accessToken, req.user.id) });
  } catch (error) {
    console.error('Could not list teacher quiz attempts:', error);
    return res.status(500).json({ error: 'Không thể tải kết quả học sinh.' });
  }
}

async function competencyProfileForTeacher(req, res) {
  try {
    return res.json({
      attempts: await quizAttemptModel.listForTeacherStudent(req.accessToken, req.user.id, req.params.studentId)
    });
  } catch (error) {
    console.error('Could not load student competency profile:', error);
    return res.status(500).json({ error: 'Không thể tải hồ sơ năng lực học sinh.' });
  }
}

async function analyticsForTeacher(req, res) {
  try {
    const now = Date.now();
    const [attempts, assignments, submissions, classes] = await Promise.all([
      quizAttemptModel.listForTeacher(req.accessToken, req.user.id),
      assignmentModel.listForTeacher(req.accessToken, req.user.id),
      submissionModel.listForTeacher(req.accessToken, req.user.id),
      req.profile.role === 'admin'
        ? catalogModel.listManagedClasses(catalogModel.getSupabaseClient(req.accessToken))
        : catalogModel.listClasses(catalogModel.getSupabaseClient(req.accessToken), req.user.id)
    ]);
    const overdueClassIds = new Set(assignments
      .filter((assignment) => assignment.published && assignment.class_id && assignment.due_at && new Date(assignment.due_at).getTime() < now)
      .map((assignment) => assignment.class_id));
    const rosters = await Promise.all(
      classes.filter((classItem) => overdueClassIds.has(classItem.id))
        .map(async (classItem) => [classItem.id, await catalogModel.listClassStudents(catalogModel.getSupabaseClient(req.accessToken), classItem.id)])
    );
    const schoolBreaks = await getSchoolBreaks();
    const activities = await learningActivityModel.listForRisk(
      learningActivityModel.riskStudentIds(attempts, rosters), now, undefined, schoolBreaks);
    const students = buildTeacherRiskStudents({ attempts, assignments, submissions, rosters, activities, schoolBreaks, now });
    const { activeAlerts, recentResolvedAlerts } = await riskAlertModel.syncTeacherRiskAlerts(
      catalogModel.getSupabaseClient(req.accessToken),
      req.user.id,
      students
    );

    const totalAttempts = attempts.length;
    const averageScore = totalAttempts
      ? Math.round(attempts.reduce((sum, attempt) => sum + (attempt.total ? (attempt.score / attempt.total) * 100 : 0), 0) / totalAttempts * 10) / 10
      : 0;
    const correctAnswers = attempts.reduce((sum, attempt) => sum + attempt.score, 0);
    const totalQuestions = attempts.reduce((sum, attempt) => sum + attempt.total, 0);
    return res.json({
      overview: {
        studentCount: students.length,
        attemptCount: totalAttempts,
        averageScore,
        accuracyRate: totalQuestions ? Math.round(correctAnswers / totalQuestions * 1000) / 10 : 0,
        supportCount: students.filter((student) => student.risk === 'Cao').length,
        insufficientDataCount: students.filter((student) => !student.enoughData).length
      },
      riskAlerts: activeAlerts,
      recentResolvedAlerts,
      students,
      recentAttempts: attempts.slice(0, 20)
    });
  } catch (error) {
    console.error('Could not build teacher analytics:', error);
    return res.status(500).json({ error: 'Không thể tải dữ liệu phân tích học tập.' });
  }
}

async function sendRiskAlertEmailsForTeacher(req, res) {
  try {
    const { getMailConfig } = require('../services/emailNotification');
    const { user, appPassword } = getMailConfig();
    if (!user || !appPassword) {
      return res.status(503).json({ error: 'Chưa cấu hình GMAIL_USER / GMAIL_APP_PASSWORD trên máy chủ để gửi email.' });
    }
    const { sendRiskAlertsForTeacher } = require('../services/riskNotification');
    const alertId = req.body?.alertId ? String(req.body.alertId).trim() : null;
    const result = await sendRiskAlertsForTeacher({
      teacherId: req.user.id,
      alertId
    });
    if (result.reason === 'alert_not_found') {
      return res.status(404).json({ error: 'Không tìm thấy cảnh báo đang mở này.' });
    }
    if (result.reason === 'no_active_alerts') {
      return res.status(400).json({ error: 'Hiện không có cảnh báo đang mở nào để gửi.' });
    }
    return res.json(result);
  } catch (error) {
    console.error('Could not send teacher risk alert emails:', error);
    return res.status(500).json({ error: 'Không thể gửi email cảnh báo cho phụ huynh lúc này.' });
  }
}

module.exports = {
  create,
  listMine,
  studyPlan,
  listForTeacher,
  competencyProfileForTeacher,
  analyticsForTeacher,
  sendRiskAlertEmailsForTeacher,
  teacherOnly
};
