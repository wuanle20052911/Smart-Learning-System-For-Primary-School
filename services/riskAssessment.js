const MIN_SCORE_ATTEMPTS = 3;
const MIN_OVERDUE_ASSIGNMENTS = 2;
const DAY_MS = 24 * 60 * 60 * 1000;
// Tín hiệu từ nhật ký learning_activities (chỉ xét khi con đã từng học đều đặn trên hệ thống).
const MIN_HISTORY_ACTIVITIES = 5;
const INACTIVE_WATCH_DAYS = 7;
const INACTIVE_HIGH_DAYS = 14;
const MIN_PREVIOUS_WEEK_MINUTES = 30;
const STUDY_TIME_DROP_RATIO = 0.4;
const TIMED_ACTIVITY_TYPES = new Set(['lesson_view', 'assignment_submit']);
const {
  isBreakDay, countSchoolDaysAfter, hasBreakBetween, vietnamDayKey, shiftDay
} = require('./schoolBreaks');

// Tóm tắt nhật ký học tập: lần học gần nhất, số ngày học (không tính kỳ nghỉ) đã bỏ
// và số phút học 7 ngày này / 7 ngày trước.
function summarizeActivities(activities = [], now = Date.now(), breaks = []) {
  let lastActiveAt = null;
  let currentSeconds = 0;
  let previousSeconds = 0;
  activities.forEach((activity) => {
    const time = new Date(activity.created_at).getTime();
    if (!Number.isFinite(time) || time > now) return;
    if (lastActiveAt === null || time > lastActiveAt) lastActiveAt = time;
    if (!TIMED_ACTIVITY_TYPES.has(activity.activity_type)) return;
    const seconds = Number(activity.duration_seconds) || 0;
    if (time > now - 7 * DAY_MS) currentSeconds += seconds;
    else if (time > now - 14 * DAY_MS) previousSeconds += seconds;
  });
  const todayKey = vietnamDayKey(now);
  return {
    count: activities.length,
    lastActiveAt,
    inactiveDays: lastActiveAt === null ? null : countSchoolDaysAfter(vietnamDayKey(lastActiveAt), todayKey, breaks),
    onBreak: isBreakDay(todayKey, breaks),
    breakInLastTwoWeeks: hasBreakBetween(shiftDay(todayKey, -13), todayKey, breaks),
    currentWeekMinutes: Math.round(currentSeconds / 60),
    previousWeekMinutes: Math.round(previousSeconds / 60)
  };
}

function assessStudentRisk({
  attempts, overdueAssignments, submittedOverdueAssignments, activities = null, schoolBreaks = [], now = Date.now()
}) {
  const scoreAttempts = attempts
    .filter((attempt) => Number.isFinite(Number(attempt.score)) && Number(attempt.total) > 0)
    .map((attempt) => ({
      score: Number(attempt.score),
      total: Number(attempt.total),
      percent: (Number(attempt.score) / Number(attempt.total)) * 100,
      createdAt: new Date(attempt.created_at).getTime()
    }))
    .sort((left, right) => right.createdAt - left.createdAt);
  const dueCount = overdueAssignments.length;
  const submittedCount = submittedOverdueAssignments.length;
  const missedCount = Math.max(0, dueCount - submittedCount);
  const hasScoreEvidence = scoreAttempts.length >= MIN_SCORE_ATTEMPTS;
  const hasCompletionEvidence = dueCount >= MIN_OVERDUE_ASSIGNMENTS;
  const reasons = [];
  let risk = 'Ổn định';

  if (hasScoreEvidence) {
    const averageScore = scoreAttempts.reduce((sum, attempt) => sum + attempt.percent, 0) / scoreAttempts.length;
    if (averageScore < 50) {
      risk = 'Cao';
      reasons.push(`Điểm trung bình thấp (${Math.round(averageScore)}% qua ${scoreAttempts.length} lượt làm bài).`);
    } else if (averageScore < 65) {
      risk = 'Theo dõi';
      reasons.push(`Điểm trung bình cần cải thiện (${Math.round(averageScore)}% qua ${scoreAttempts.length} lượt làm bài).`);
    }

    if (scoreAttempts.length >= 4) {
      const recent = scoreAttempts.slice(0, 2);
      const previous = scoreAttempts.slice(2, 4);
      const recentAverage = recent.reduce((sum, attempt) => sum + attempt.percent, 0) / recent.length;
      const previousAverage = previous.reduce((sum, attempt) => sum + attempt.percent, 0) / previous.length;
      const decline = previousAverage - recentAverage;
      if (decline >= 15) {
        risk = 'Cao';
        reasons.push(`Điểm giảm ${Math.round(decline)} điểm phần trăm qua các lượt gần đây.`);
      } else if (decline >= 10) {
        if (risk !== 'Cao') risk = 'Theo dõi';
        reasons.push(`Điểm có xu hướng giảm ${Math.round(decline)} điểm phần trăm.`);
      }
    }
  }

  if (hasCompletionEvidence && missedCount > 0) {
    if (missedCount >= 2 || missedCount / dueCount >= 0.6) {
      risk = 'Cao';
      reasons.push(`Chưa nộp ${missedCount}/${dueCount} bài đã quá hạn.`);
    } else {
      if (risk !== 'Cao') risk = 'Theo dõi';
      reasons.push(`Còn ${missedCount} bài đã quá hạn chưa nộp.`);
    }
  }

  // activities === null nghĩa là chưa có bảng nhật ký: bỏ qua các tín hiệu này.
  const engagement = activities ? summarizeActivities(activities, now, schoolBreaks) : null;
  const hasActivityEvidence = Boolean(engagement && engagement.count >= MIN_HISTORY_ACTIVITIES);
  // Đang trong kỳ nghỉ thì không xét chuyện nghỉ học hay thời gian học giảm.
  if (hasActivityEvidence && !engagement.onBreak) {
    if (engagement.inactiveDays >= INACTIVE_HIGH_DAYS) {
      risk = 'Cao';
      reasons.push(`Không có hoạt động học tập trong ${engagement.inactiveDays} ngày học liên tiếp.`);
    } else if (engagement.inactiveDays >= INACTIVE_WATCH_DAYS) {
      if (risk !== 'Cao') risk = 'Theo dõi';
      reasons.push(`Không có hoạt động học tập trong ${engagement.inactiveDays} ngày học liên tiếp.`);
    } else if (
      !engagement.breakInLastTwoWeeks
      && engagement.previousWeekMinutes >= MIN_PREVIOUS_WEEK_MINUTES
      && engagement.currentWeekMinutes <= engagement.previousWeekMinutes * STUDY_TIME_DROP_RATIO
    ) {
      if (risk !== 'Cao') risk = 'Theo dõi';
      const drop = Math.round((1 - engagement.currentWeekMinutes / engagement.previousWeekMinutes) * 100);
      reasons.push(`Thời gian học 7 ngày qua giảm ${drop}% (${engagement.previousWeekMinutes} → ${engagement.currentWeekMinutes} phút).`);
    }
  }

  const enoughData = hasScoreEvidence || hasCompletionEvidence || hasActivityEvidence;
  if (!enoughData) risk = 'Chưa đủ dữ liệu';

  const averageScore = scoreAttempts.length
    ? Math.round(scoreAttempts.reduce((sum, attempt) => sum + attempt.percent, 0) / scoreAttempts.length * 10) / 10
    : null;

  return {
    attempts: scoreAttempts.length,
    averageScore,
    overdueAssignments: dueCount,
    submittedOverdueAssignments: submittedCount,
    missedOverdueAssignments: missedCount,
    completionRate: dueCount ? Math.round(submittedCount / dueCount * 100) : null,
    lastActiveAt: engagement?.lastActiveAt ? new Date(engagement.lastActiveAt).toISOString() : null,
    studyMinutes7d: engagement ? engagement.currentWeekMinutes : null,
    enoughData,
    risk,
    reasons
  };
}

const RISK_RANK = { Cao: 0, 'Theo dõi': 1, 'Chưa đủ dữ liệu': 2, 'Ổn định': 3 };

// Gom lượt làm bài, bài tập quá hạn và bài nộp của một giáo viên thành danh sách
// học sinh kèm mức rủi ro. Dùng chung cho trang Phân tích và job cảnh báo hằng ngày.
// rosters: [[classId, [{ id | student_id, full_name, email }]]]
// activities: dòng learning_activities của các học sinh (null nếu chưa có bảng nhật ký).
function buildTeacherRiskStudents({
  attempts = [], assignments = [], submissions = [], rosters = [], activities = null, schoolBreaks = [], now = Date.now()
}) {
  const overdueAssignments = assignments.filter((assignment) => (
    assignment.published
    && assignment.class_id
    && assignment.due_at
    && new Date(assignment.due_at).getTime() < now
  ));
  const relevantClassIds = new Set(overdueAssignments.map((assignment) => assignment.class_id));
  const byStudent = new Map();
  attempts.forEach((attempt) => {
    const current = byStudent.get(attempt.student_id) || {
      student_id: attempt.student_id,
      student_name: attempt.student_name || 'Học sinh chưa cập nhật',
      student_email: attempt.student_email,
      attempts: [],
      lastAttemptAt: attempt.created_at
    };
    current.attempts.push(attempt);
    if (new Date(attempt.created_at) > new Date(current.lastAttemptAt)) current.lastAttemptAt = attempt.created_at;
    byStudent.set(attempt.student_id, current);
  });

  rosters.filter(([classId]) => relevantClassIds.has(classId)).forEach(([classId, students]) => {
    (students || []).forEach((student) => {
      const studentId = student.id || student.student_id;
      if (!studentId) return;
      const current = byStudent.get(studentId) || {
        student_id: studentId,
        student_name: student.full_name || 'Học sinh chưa cập nhật',
        student_email: student.email || '',
        attempts: [],
        lastAttemptAt: null
      };
      if (!current.classIds) current.classIds = new Set();
      current.classIds.add(classId);
      byStudent.set(studentId, current);
    });
  });

  const submissionsByStudent = new Map();
  submissions.forEach((submission) => {
    if (!submissionsByStudent.has(submission.student_id)) submissionsByStudent.set(submission.student_id, new Set());
    submissionsByStudent.get(submission.student_id).add(submission.assignment_id);
  });

  const activitiesByStudent = new Map();
  (activities || []).forEach((activity) => {
    if (!activitiesByStudent.has(activity.student_id)) activitiesByStudent.set(activity.student_id, []);
    activitiesByStudent.get(activity.student_id).push(activity);
  });

  return [...byStudent.values()].map((student) => {
    const classIds = student.classIds || new Set();
    const studentSubmissions = submissionsByStudent.get(student.student_id) || new Set();
    const studentOverdue = overdueAssignments.filter((assignment) => classIds.has(assignment.class_id));
    const completedOverdue = studentOverdue.filter((assignment) => studentSubmissions.has(assignment.id));
    const assessment = assessStudentRisk({
      attempts: student.attempts,
      overdueAssignments: studentOverdue,
      submittedOverdueAssignments: completedOverdue,
      activities: activities ? activitiesByStudent.get(student.student_id) || [] : null,
      schoolBreaks,
      now
    });
    const correctAnswers = student.attempts.reduce((sum, attempt) => sum + Number(attempt.score || 0), 0);
    const totalQuestions = student.attempts.reduce((sum, attempt) => sum + Number(attempt.total || 0), 0);
    return {
      student_id: student.student_id,
      student_name: student.student_name,
      student_email: student.student_email,
      attempts: assessment.attempts,
      averageScore: assessment.averageScore,
      accuracyRate: totalQuestions ? Math.round(correctAnswers / totalQuestions * 1000) / 10 : null,
      completionRate: assessment.completionRate,
      overdueAssignments: assessment.overdueAssignments,
      missedOverdueAssignments: assessment.missedOverdueAssignments,
      enoughData: assessment.enoughData,
      risk: assessment.risk,
      reasons: assessment.reasons,
      lastAttemptAt: student.lastAttemptAt,
      lastActiveAt: assessment.lastActiveAt,
      studyMinutes7d: assessment.studyMinutes7d
    };
  }).sort((a, b) => RISK_RANK[a.risk] - RISK_RANK[b.risk] || (a.averageScore ?? Infinity) - (b.averageScore ?? Infinity));
}

// Chỉ báo phụ huynh khi cảnh báo mới xuất hiện hoặc tăng từ "Theo dõi" lên "Cao",
// để không gửi lặp mỗi ngày cho cùng một cảnh báo.
function shouldNotifyParent(alert) {
  if (!alert || alert.status !== 'active') return false;
  if (!alert.parent_notified_level) return true;
  return alert.parent_notified_level === 'Theo dõi' && alert.risk_level === 'Cao';
}

module.exports = {
  assessStudentRisk,
  summarizeActivities,
  buildTeacherRiskStudents,
  shouldNotifyParent,
  MIN_SCORE_ATTEMPTS,
  MIN_OVERDUE_ASSIGNMENTS
};
