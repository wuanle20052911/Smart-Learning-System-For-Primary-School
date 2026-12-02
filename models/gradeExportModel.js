const { getSupabaseClient } = require('./supabaseClient');
const catalogModel = require('./catalogModel');

async function getClass(accessToken, classId) {
  const { data, error } = await getSupabaseClient(accessToken)
    .from('classes')
    .select('id,name,grade,created_by,assigned_teacher_id')
    .eq('id', classId)
    .maybeSingle();
  if (error) throw error;
  return data;
}

// Chỉ đọc bài tập do chính giáo viên giao cho lớp; RLS của Supabase vẫn áp dụng thêm.
async function loadExportData(accessToken, teacherId, classId, assignmentId = null) {
  const client = getSupabaseClient(accessToken);
  let query = client.from('assignments')
    .select('id,title,class_id,target_student_id,due_at,published,created_at')
    .eq('class_id', classId)
    .eq('created_by', teacherId)
    .eq('published', true)
    .order('created_at', { ascending: true });
  if (assignmentId) query = query.eq('id', assignmentId);
  const { data: assignments, error: assignmentError } = await query;
  if (assignmentError) throw assignmentError;

  const students = await catalogModel.listClassStudents(client, classId);
  const ids = assignments.map((assignment) => assignment.id);
  const { data: submissions, error: submissionError } = ids.length
    ? await client.from('assignment_submissions')
      .select('id,assignment_id,student_id,score,correct_count,total_questions,submitted_at')
      .in('assignment_id', ids)
    : { data: [], error: null };
  if (submissionError) throw submissionError;

  let feedback = [];
  if (assignmentId && submissions.length) {
    const { data, error } = await client.from('feedback')
      .select('submission_id,comment,created_at')
      .in('submission_id', submissions.map((submission) => submission.id));
    if (error) throw error;
    feedback = data;
  }
  return { assignments, students, submissions, feedback };
}

module.exports = { getClass, loadExportData };
