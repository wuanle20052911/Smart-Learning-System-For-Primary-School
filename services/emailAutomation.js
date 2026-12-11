const { getSupabaseAdminClient } = require('../models/supabaseAdminClient');
const {
  notifyNewAssignment,
  notifyIncompleteAssignment,
  notifyLearningReport
} = require('./emailNotification');

const unique = (values) => [...new Set(values.filter(Boolean))];

async function notifyAssignmentRecipients(assignment) {
  if (!assignment.published) return { sent: 0, skipped: 0 };
  const client = getSupabaseAdminClient();
  const studentIds = [];

  if (assignment.target_student_id) {
    studentIds.push(assignment.target_student_id);
  } else if (assignment.class_id) {
    const { data: members, error } = await client.from('class_members')
      .select('student_id').eq('class_id', assignment.class_id);
    if (error) throw error;
    studentIds.push(...(members || []).map((item) => item.student_id));
  }
  const ids = unique(studentIds);
  if (!ids.length) return { sent: 0, skipped: 0 };

  const [{ data: students, error: studentError }, { data: links, error: linkError }, { data: classRow, error: classError }] = await Promise.all([
    client.from('users').select('id,email,full_name').in('id', ids),
    client.from('parent_student_links').select('parent_id,student_id').in('student_id', ids),
    assignment.class_id
      ? client.from('classes').select('id,name').eq('id', assignment.class_id).maybeSingle()
      : Promise.resolve({ data: null, error: null })
  ]);
  if (studentError) throw studentError;
  if (linkError) throw linkError;
  if (classError) throw classError;

  const parentIds = unique((links || []).map((link) => link.parent_id));
  const { data: parents, error: parentError } = parentIds.length
    ? await client.from('users').select('id,email,full_name').in('id', parentIds)
    : { data: [], error: null };
  if (parentError) throw parentError;

  const studentMap = new Map((students || []).map((student) => [student.id, student]));
  const parentMap = new Map((parents || []).map((parent) => [parent.id, parent]));
  let sent = 0;
  let skipped = 0;

  for (const link of links || []) {
    const student = studentMap.get(link.student_id);
    const parent = parentMap.get(link.parent_id);
    if (!student?.email || !parent?.email) {
      skipped += 1;
      continue;
    }
    const result = await notifyNewAssignment({
      parentEmail: parent.email,
      parentName: parent.full_name,
      studentName: student.full_name || 'Học sinh',
      className: classRow?.name,
      title: assignment.title,
      dueAt: assignment.due_at ? new Date(assignment.due_at).toLocaleString('vi-VN') : null
    });
    if (result.sent) sent += 1;
    else skipped += 1;
  }
  return { sent, skipped };
}

async function sendIncompleteAssignmentReminders() {
  const client = getSupabaseAdminClient();
  const [{ data: assignments, error: assignmentError }, { data: submissions, error: submissionError }] = await Promise.all([
    client.from('assignments').select('id,title,due_at,class_id,target_student_id,published').eq('published', true),
    client.from('assignment_submissions').select('assignment_id,student_id')
  ]);
  if (assignmentError) throw assignmentError;
  if (submissionError) throw submissionError;

  const submitted = new Set((submissions || []).map((row) => `${row.assignment_id}:${row.student_id}`));
  let sent = 0;
  let skipped = 0;

  for (const assignment of assignments || []) {
    let studentIds = [];
    if (assignment.target_student_id) {
      studentIds = [assignment.target_student_id];
    } else if (assignment.class_id) {
      const { data: members, error } = await client.from('class_members')
        .select('student_id').eq('class_id', assignment.class_id);
      if (error) throw error;
      studentIds = (members || []).map((member) => member.student_id);
    }

    for (const studentId of unique(studentIds)) {
      if (submitted.has(`${assignment.id}:${studentId}`)) continue;
      const [{ data: student, error: studentError }, { data: links, error: linkError }] = await Promise.all([
        client.from('users').select('id,email,full_name').eq('id', studentId).maybeSingle(),
        client.from('parent_student_links').select('parent_id').eq('student_id', studentId)
      ]);
      if (studentError) throw studentError;
      if (linkError) throw linkError;
      const parentIds = unique((links || []).map((link) => link.parent_id));
      if (!parentIds.length) {
        skipped += 1;
        continue;
      }
      const { data: parents, error: parentError } = await client.from('users')
        .select('id,email,full_name').in('id', parentIds);
      if (parentError) throw parentError;
      for (const parent of parents || []) {
        if (!parent.email) {
          skipped += 1;
          continue;
        }
        const result = await notifyIncompleteAssignment({
          parentEmail: parent.email,
          parentName: parent.full_name,
          studentName: student?.full_name || 'Học sinh',
          title: assignment.title,
          dueAt: assignment.due_at ? new Date(assignment.due_at).toLocaleString('vi-VN') : null
        });
        if (result.sent) sent += 1;
        else skipped += 1;
      }
    }
  }
  return { sent, skipped };
}

async function sendWeeklyLearningReports() {
  const client = getSupabaseAdminClient();
  const from = new Date();
  from.setDate(from.getDate() - 7);

  const [{ data: links, error: linkError }, { data: attempts, error: attemptError }, { data: submissions, error: submissionError }] = await Promise.all([
    client.from('parent_student_links').select('parent_id,student_id'),
    client.from('quiz_attempts').select('student_id,title,score,total,created_at').gte('created_at', from.toISOString()),
    client.from('assignment_submissions').select('student_id,score,total_questions,submitted_at').gte('submitted_at', from.toISOString())
  ]);
  if (linkError) throw linkError;
  if (attemptError) throw attemptError;
  if (submissionError) throw submissionError;

  const userIds = unique((links || []).flatMap((link) => [link.parent_id, link.student_id]));
  const { data: users, error: userError } = userIds.length
    ? await client.from('users').select('id,email,full_name').in('id', userIds)
    : { data: [], error: null };
  if (userError) throw userError;
  const userMap = new Map((users || []).map((user) => [user.id, user]));
  let sent = 0;
  let skipped = 0;

  for (const link of links || []) {
    const parent = userMap.get(link.parent_id);
    const student = userMap.get(link.student_id);
    if (!parent?.email || !student?.email) {
      skipped += 1;
      continue;
    }
    const studentAttempts = (attempts || []).filter((item) => item.student_id === student.id);
    const studentSubmissions = (submissions || []).filter((item) => item.student_id === student.id);
    const attemptAverage = studentAttempts.length
      ? (studentAttempts.reduce((sum, item) => sum + (item.total ? item.score / item.total * 100 : 0), 0) / studentAttempts.length).toFixed(1)
      : '0.0';
    const assignmentAverage = studentSubmissions.length
      ? (studentSubmissions.reduce((sum, item) => sum + Number(item.score || 0), 0) / studentSubmissions.length).toFixed(1)
      : '0.0';
    const summary = [
      `- Lượt luyện tập: ${studentAttempts.length}`,
      `- Điểm luyện tập trung bình: ${attemptAverage}%`,
      `- Bài tập đã nộp: ${studentSubmissions.length}`,
      `- Điểm bài tập trung bình: ${assignmentAverage}%`
    ].join('\n');
    const result = await notifyLearningReport({
      parentEmail: parent.email,
      parentName: parent.full_name,
      studentName: student.full_name || 'Học sinh',
      periodText: '7 ngày gần nhất',
      summary
    });
    if (result.sent) sent += 1;
    else skipped += 1;
  }
  return { sent, skipped };
}

function startEmailAutomationSchedule() {
  const enabled = process.env.EMAIL_AUTOMATION_ENABLED !== 'false';
  if (!enabled) return null;

  const runDaily = async () => {
    try {
      await sendIncompleteAssignmentReminders();
      if (new Date().getDay() === 0) await sendWeeklyLearningReports();
    } catch (error) {
      const { notifyCriticalError } = require('./emailNotification');
      await notifyCriticalError({
        title: 'Email automation failed',
        message: 'Không thể chạy tác vụ nhắc nhở/báo cáo tự động.',
        context: error.stack || error.message
      });
    }
    // Chạy riêng để lỗi của nhắc nhở không chặn cảnh báo học tập và ngược lại.
    try {
      const { sendLearningRiskAlerts } = require('./riskNotification');
      await sendLearningRiskAlerts();
    } catch (error) {
      const { notifyCriticalError } = require('./emailNotification');
      await notifyCriticalError({
        title: 'Learning-risk alerts failed',
        message: 'Không thể đánh giá hoặc gửi cảnh báo học tập cho phụ huynh.',
        context: error.stack || error.message
      });
    }
  };

  const now = new Date();
  const next = new Date(now);
  next.setHours(8, 0, 0, 0);
  if (next <= now) next.setDate(next.getDate() + 1);
  const initialDelay = next.getTime() - now.getTime();
  setTimeout(() => {
    runDaily();
    setInterval(runDaily, 24 * 60 * 60 * 1000);
  }, initialDelay);
  return initialDelay;
}

module.exports = {
  notifyAssignmentRecipients,
  sendIncompleteAssignmentReminders,
  sendWeeklyLearningReports,
  startEmailAutomationSchedule
};
