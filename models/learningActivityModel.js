const { getSupabaseAdminClient } = require('./supabaseAdminClient');
const { schoolDaysWindowStart, vietnamDayKey } = require('../services/schoolBreaks');

const ACTIVITY_FIELDS = 'id,student_id,activity_type,lesson_id,source_id,title,duration_seconds,score,total,metadata,created_at';
const PAGE_SIZE = 1000;
const CHUNK_SIZE = 200;

async function record(studentId, activity, client = getSupabaseAdminClient()) {
  if (activity.lesson_id) {
    const { data: lesson, error: lessonError } = await client
      .from('lessons')
      .select('id,title,published')
      .eq('id', activity.lesson_id)
      .maybeSingle();
    if (lessonError) throw lessonError;
    if (!lesson?.published) {
      const error = new Error('Không tìm thấy bài học đã xuất bản.');
      error.code = 'LESSON_NOT_FOUND';
      throw error;
    }
    if (activity.activity_type === 'lesson_view') activity = { ...activity, title: lesson.title };
  }

  const { data, error } = await client
    .from('learning_activities')
    .insert({ ...activity, student_id: studentId })
    .select('id,activity_type,created_at')
    .single();
  if (error) throw error;
  return data;
}

// Trang nhật ký của phụ huynh: mới nhất trước, phân trang bằng mốc thời gian.
async function listForStudent(studentId, { before = null, limit = 30 } = {}, client = getSupabaseAdminClient()) {
  let query = client
    .from('learning_activities')
    .select(ACTIVITY_FIELDS)
    .eq('student_id', studentId)
    .order('created_at', { ascending: false })
    .order('id', { ascending: false })
    .limit(limit + 1);
  if (before) query = query.lt('created_at', before);
  const { data, error } = await query;
  if (error) throw error;
  const rows = data || [];
  return { items: rows.slice(0, limit), hasMore: rows.length > limit };
}

// Hoạt động của nhiều học sinh từ một mốc thời gian, dùng cho thống kê và cảnh báo rủi ro.
async function listSince(studentIds, sinceIso, client = getSupabaseAdminClient(), fields = ACTIVITY_FIELDS) {
  const ids = [...new Set(studentIds.filter(Boolean))];
  const rows = [];
  for (let index = 0; index < ids.length; index += CHUNK_SIZE) {
    const chunk = ids.slice(index, index + CHUNK_SIZE);
    for (let offset = 0; ; offset += PAGE_SIZE) {
      const { data, error } = await client
        .from('learning_activities')
        .select(fields)
        .in('student_id', chunk)
        .gte('created_at', sinceIso)
        .order('created_at', { ascending: false })
        .order('id')
        .range(offset, offset + PAGE_SIZE - 1);
      if (error) throw error;
      rows.push(...(data || []));
      if (!data || data.length < PAGE_SIZE) break;
    }
  }
  return rows;
}

const RISK_HISTORY_SCHOOL_DAYS = 60;

// Nhật ký cho đánh giá rủi ro: 60 ngày học gần nhất (không tính kỳ nghỉ). Trả về null
// khi chưa chạy migration 056 để các tín hiệu dựa trên nhật ký được bỏ qua thay vì báo
// "nghỉ học" sai.
async function listForRisk(studentIds, now = Date.now(), client = getSupabaseAdminClient(), schoolBreaks = []) {
  if (!studentIds.length) return [];
  const startKey = schoolDaysWindowStart(vietnamDayKey(now), RISK_HISTORY_SCHOOL_DAYS, schoolBreaks);
  // Mốc 00:00 giờ Việt Nam của ngày bắt đầu.
  const since = new Date(Date.parse(`${startKey}T00:00:00+07:00`)).toISOString();
  try {
    return await listSince(studentIds, since, client, 'student_id,activity_type,duration_seconds,created_at');
  } catch (error) {
    if (['42P01', 'PGRST205'].includes(error?.code)) return null;
    throw error;
  }
}

// Học sinh mà bảng rủi ro của giáo viên sẽ xét: có lượt làm bài hoặc thuộc lớp có bài quá hạn.
function riskStudentIds(attempts = [], rosters = []) {
  return [...new Set([
    ...attempts.map((attempt) => attempt.student_id),
    ...rosters.flatMap(([, students]) => (students || []).map((student) => student.id || student.student_id))
  ].filter(Boolean))];
}

module.exports = { record, listForStudent, listSince, listForRisk, riskStudentIds };
