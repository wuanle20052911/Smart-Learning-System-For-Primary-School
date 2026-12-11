const learningActivityModel = require('../models/learningActivityModel');
const { normalizeClientActivity } = require('../services/learningActivity');

const MISSING_TABLE_CODES = new Set(['42P01', 'PGRST205']);

function isMissingTable(error) {
  return MISSING_TABLE_CODES.has(error?.code) && /learning_activities/i.test(error?.message || '');
}

async function create(req, res) {
  if (req.profile?.role !== 'student') {
    return res.status(403).json({ error: 'Chỉ học sinh mới được ghi nhận hoạt động học tập.' });
  }
  const { activity, error } = normalizeClientActivity(req.body);
  if (error) return res.status(400).json({ error });

  try {
    return res.status(201).json({ activity: await learningActivityModel.record(req.user.id, activity) });
  } catch (recordError) {
    if (recordError.code === 'LESSON_NOT_FOUND') return res.status(404).json({ error: recordError.message });
    if (isMissingTable(recordError)) {
      return res.status(503).json({ error: 'Quản trị viên cần chạy migration supabase/056_create_learning_activities.sql.' });
    }
    console.error('Could not record learning activity:', recordError);
    return res.status(500).json({ error: 'Không thể ghi nhận hoạt động học tập.' });
  }
}

// Ghi một lượt hỏi trợ lý AI sau khi server trả lời thành công. Không lưu nội dung câu hỏi.
// Câu hỏi bị từ chối (ngoài phạm vi học tập hoặc không an toàn) không tính là hoạt động học:
// controller đánh dấu res.locals.aiChatRefused trước khi trả lời.
function recordAIChatOnSuccess(req, res) {
  if (req.profile?.role !== 'student') return;
  res.on('finish', () => {
    if (res.statusCode !== 200 || res.locals.aiChatRefused) return;
    learningActivityModel.record(req.user.id, {
      activity_type: 'ai_chat',
      title: 'Hỏi trợ lý học tập',
      metadata: {}
    }).catch((error) => {
      if (!isMissingTable(error)) console.error('Could not record AI chat activity:', error);
    });
  });
}

module.exports = { create, recordAIChatOnSuccess, isMissingTable };
