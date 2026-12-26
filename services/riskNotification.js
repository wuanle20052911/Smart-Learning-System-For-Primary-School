const { getSupabaseAdminClient } = require('../models/supabaseAdminClient');
const { syncTeacherRiskAlerts } = require('../models/riskAlertModel');
const { buildTeacherRiskStudents, shouldNotifyParent } = require('./riskAssessment');
const { notifyLearningRisk } = require('./emailNotification');
const learningActivityModel = require('../models/learningActivityModel');
const { getSchoolBreaks } = require('./schoolBreaks');

const ATTEMPT_FIELDS = 'id,student_id,lesson_id,student_name,student_email,title,score,total,created_at';
const ASSIGNMENT_FIELDS = 'id,class_id,due_at,published,created_by';
const unique = (values) => [...new Set(values.filter(Boolean))];

async function must(query) {
  const { data, error } = await query;
  if (error) throw error;
  return data || [];
}

// Đọc dữ liệu của một giáo viên bằng service-role client (giống trang Phân tích,
// nhưng không cần giáo viên đăng nhập).
async function loadTeacherData(client, teacherId, now, schoolBreaks = []) {
  const lessons = await must(client.from('lessons').select('id').eq('created_by', teacherId));
  const lessonIds = lessons.map((lesson) => lesson.id);
  const [attempts, assignments] = await Promise.all([
    lessonIds.length
      ? must(client.from('quiz_attempts').select(ATTEMPT_FIELDS).in('lesson_id', lessonIds)
        .order('created_at', { ascending: false }).limit(200))
      : [],
    must(client.from('assignments').select(ASSIGNMENT_FIELDS).eq('created_by', teacherId))
  ]);
  const assignmentIds = assignments.map((assignment) => assignment.id);
  const submissions = assignmentIds.length
    ? await must(client.from('assignment_submissions').select('assignment_id,student_id').in('assignment_id', assignmentIds))
    : [];

  const overdueClassIds = unique(assignments
    .filter((assignment) => assignment.published && assignment.class_id && assignment.due_at && new Date(assignment.due_at).getTime() < now)
    .map((assignment) => assignment.class_id));
  const members = overdueClassIds.length
    ? await must(client.from('class_members').select('class_id,student_id').in('class_id', overdueClassIds))
    : [];
  const memberIds = unique(members.map((member) => member.student_id));
  const memberUsers = memberIds.length
    ? await must(client.from('users').select('id,full_name,email').in('id', memberIds))
    : [];
  const userById = new Map(memberUsers.map((user) => [user.id, user]));
  const rosters = overdueClassIds.map((classId) => [
    classId,
    members.filter((member) => member.class_id === classId)
      .map((member) => userById.get(member.student_id) || { id: member.student_id })
  ]);
  const activities = await learningActivityModel.listForRisk(
    learningActivityModel.riskStudentIds(attempts, rosters), now, client, schoolBreaks);
  return { attempts, assignments, submissions, rosters, activities, schoolBreaks };
}

async function listTeacherIds(client) {
  const [lessons, assignments] = await Promise.all([
    must(client.from('lessons').select('created_by')),
    must(client.from('assignments').select('created_by'))
  ]);
  return unique([...lessons, ...assignments].map((row) => row.created_by));
}

async function notifyParentsForAlerts(client, alerts, { notify, now }) {
  const studentIds = unique(alerts.map((alert) => alert.student_id));
  const teacherIds = unique(alerts.map((alert) => alert.teacher_id));
  const links = await must(client.from('parent_student_links').select('parent_id,student_id').in('student_id', studentIds));
  const userIds = unique([...studentIds, ...teacherIds, ...links.map((link) => link.parent_id)]);
  const users = await must(client.from('users').select('id,full_name,email').in('id', userIds));
  const userById = new Map(users.map((user) => [user.id, user]));
  let sent = 0;
  let skipped = 0;

  for (const alert of alerts) {
    const parents = links.filter((link) => link.student_id === alert.student_id)
      .map((link) => userById.get(link.parent_id))
      .filter((parent) => parent?.email);
    if (!parents.length) {
      // Chưa có phụ huynh liên kết: không đánh dấu, để báo khi phụ huynh liên kết sau này.
      skipped += 1;
      continue;
    }
    const student = userById.get(alert.student_id);
    const teacher = userById.get(alert.teacher_id);
    const reasons = String(alert.reason || '').split(/(?<=\.)\s+/).map((item) => item.trim()).filter(Boolean);
    let delivered = 0;
    for (const parent of parents) {
      const result = await notify({
        parentEmail: parent.email,
        parentName: parent.full_name,
        studentName: student?.full_name || 'Học sinh',
        teacherName: teacher?.full_name,
        riskLevel: alert.risk_level,
        reasons
      });
      if (result?.sent) delivered += 1;
    }
    if (!delivered) {
      skipped += 1;
      continue;
    }
    sent += delivered;
    const { error } = await client.from('risk_alerts')
      .update({ parent_notified_level: alert.risk_level, parent_notified_at: new Date(now).toISOString() })
      .eq('id', alert.id)
      .eq('status', 'active');
    if (error && error.code !== '42703') throw error;
  }
  return { sent, skipped };
}

// Giáo viên chủ động gửi email cảnh báo cho phụ huynh của 1 cảnh báo hoặc toàn bộ cảnh báo đang mở.
async function sendRiskAlertsForTeacher({
  teacherId,
  alertId = null,
  client = getSupabaseAdminClient(),
  notify = notifyLearningRisk,
  now = Date.now()
}) {
  if (!teacherId) throw new Error('Thiếu mã giáo viên.');
  let query = client.from('risk_alerts')
    .select('id,teacher_id,student_id,risk_level,reason,status')
    .eq('teacher_id', teacherId)
    .eq('status', 'active');
  if (alertId) query = query.eq('id', alertId);
  const alerts = await must(query);
  if (!alerts.length) {
    return { alerts: 0, sent: 0, skipped: 0, reason: alertId ? 'alert_not_found' : 'no_active_alerts' };
  }
  const { sent, skipped } = await notifyParentsForAlerts(client, alerts, { notify, now });
  return { alerts: alerts.length, sent, skipped };
}

// Job hằng ngày: đánh giá lại rủi ro của mọi học sinh rồi gửi email cho phụ huynh
// khi có cảnh báo mới hoặc cảnh báo tăng từ "Theo dõi" lên "Cao".
async function sendLearningRiskAlerts({
  client = getSupabaseAdminClient(),
  notify = notifyLearningRisk,
  now = Date.now()
} = {}) {
  const teacherIds = await listTeacherIds(client);
  const schoolBreaks = await getSchoolBreaks(client);
  const activeAlerts = [];
  for (const teacherId of teacherIds) {
    const data = await loadTeacherData(client, teacherId, now, schoolBreaks);
    const students = buildTeacherRiskStudents({ ...data, now });
    const result = await syncTeacherRiskAlerts(client, teacherId, students);
    activeAlerts.push(...result.activeAlerts);
  }
  if (!activeAlerts.length) return { teachers: teacherIds.length, activeAlerts: 0, sent: 0, skipped: 0 };

  const { data: notifyState, error } = await client.from('risk_alerts')
    .select('id,parent_notified_level')
    .in('id', activeAlerts.map((alert) => alert.id));
  if (error) {
    if (error.code === '42703') {
      console.warn('Learning-risk parent emails skipped: run supabase/055_risk_alert_parent_notifications.sql.');
      return { teachers: teacherIds.length, activeAlerts: activeAlerts.length, sent: 0, skipped: activeAlerts.length, reason: 'migration_missing' };
    }
    throw error;
  }
  const notifiedById = new Map((notifyState || []).map((row) => [row.id, row.parent_notified_level]));
  const pending = activeAlerts
    .map((alert) => ({ ...alert, parent_notified_level: notifiedById.get(alert.id) || null }))
    .filter(shouldNotifyParent);
  const { sent, skipped } = pending.length
    ? await notifyParentsForAlerts(client, pending, { notify, now })
    : { sent: 0, skipped: 0 };
  return { teachers: teacherIds.length, activeAlerts: activeAlerts.length, pending: pending.length, sent, skipped };
}

module.exports = { sendLearningRiskAlerts, sendRiskAlertsForTeacher };
