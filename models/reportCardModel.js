const { getSupabaseClient } = require('./supabaseClient');
const { getSupabaseAdminClient } = require('./supabaseAdminClient');
const catalogModel = require('./catalogModel');
const { getClass } = require('./gradeExportModel');

const COMMENT_FIELDS = 'strengths,improvements,parent_note,updated_at';

// Đọc bằng token của giáo viên nên RLS của Supabase vẫn áp dụng; chỉ lấy bài do chính giáo viên giao.
async function loadStudentData(accessToken, teacherId, classId, studentId) {
  const client = getSupabaseClient(accessToken);
  const students = await catalogModel.listClassStudents(client, classId);
  const student = students.find((item) => item.id === studentId) || null;
  if (!student) return { student: null };

  const { data: assignments, error: assignmentError } = await client.from('assignments')
    .select('id,title,class_id,target_student_id,due_at,published,created_at')
    .eq('class_id', classId)
    .eq('created_by', teacherId)
    .eq('published', true)
    .order('created_at', { ascending: true });
  if (assignmentError) throw assignmentError;

  const ids = assignments.map((assignment) => assignment.id);
  const { data: submissions, error: submissionError } = ids.length
    ? await client.from('assignment_submissions')
      .select('id,assignment_id,student_id,score,correct_count,total_questions,submitted_at')
      .eq('student_id', studentId)
      .in('assignment_id', ids)
    : { data: [], error: null };
  if (submissionError) throw submissionError;

  let feedback = [];
  if (submissions.length) {
    const { data, error } = await client.from('feedback')
      .select('submission_id,comment,created_at')
      .in('submission_id', submissions.map((submission) => submission.id));
    if (error) throw error;
    feedback = data || [];
  }
  return { student, assignments, submissions, feedback };
}

async function getComment(classId, studentId, teacherId) {
  const { data, error } = await getSupabaseAdminClient().from('report_card_comments')
    .select(COMMENT_FIELDS)
    .eq('class_id', classId)
    .eq('student_id', studentId)
    .eq('teacher_id', teacherId)
    .maybeSingle();
  if (error) throw error;
  return data;
}

async function saveComment(classId, studentId, teacherId, comment) {
  const { data, error } = await getSupabaseAdminClient().from('report_card_comments')
    .upsert({
      class_id: classId,
      student_id: studentId,
      teacher_id: teacherId,
      ...comment,
      updated_at: new Date().toISOString()
    }, { onConflict: 'class_id,student_id,teacher_id' })
    .select(COMMENT_FIELDS)
    .single();
  if (error) throw error;
  return data;
}

module.exports = { getClass, loadStudentData, getComment, saveComment };
