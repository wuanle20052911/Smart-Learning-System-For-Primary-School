// Kiểu hoạt động học sinh có thể tự báo qua API. Quiz, bài nộp và hoàn thành bài
// được trigger trong database ghi, còn hỏi AI do server ghi, nên không nhận từ client.
const CLIENT_ACTIVITY_TYPES = new Set(['lesson_view', 'game_play']);
const MIN_LESSON_VIEW_SECONDS = 15;
const MAX_DURATION_SECONDS = 4 * 60 * 60;
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const gameTypePattern = /^[a-z0-9-]{1,40}$/;

function invalid(message) {
  return { error: message };
}

// Trả về { activity } đã chuẩn hoá hoặc { error } nếu dữ liệu không hợp lệ.
function normalizeClientActivity(body) {
  const type = body?.type;
  if (!CLIENT_ACTIVITY_TYPES.has(type)) return invalid('Loại hoạt động không hợp lệ.');

  const lessonId = body.lessonId ?? null;
  if (lessonId !== null && (typeof lessonId !== 'string' || !uuidPattern.test(lessonId))) {
    return invalid('Mã bài học không hợp lệ.');
  }
  if (type === 'lesson_view' && !lessonId) return invalid('Thiếu mã bài học.');

  const duration = Number(body.durationSeconds);
  if (!Number.isFinite(duration) || duration < 0) return invalid('Thời gian học không hợp lệ.');
  const durationSeconds = Math.min(MAX_DURATION_SECONDS, Math.round(duration));
  if (type === 'lesson_view' && durationSeconds < MIN_LESSON_VIEW_SECONDS) {
    return invalid('Thời gian xem bài quá ngắn để ghi nhận.');
  }

  const title = typeof body.title === 'string' ? body.title.trim().slice(0, 300) : '';
  const activity = { activity_type: type, lesson_id: lessonId, title, duration_seconds: durationSeconds, metadata: {} };

  if (type === 'game_play') {
    const score = Number(body.score);
    const total = Number(body.total);
    if (!Number.isInteger(total) || total <= 0 || total > 200 || !Number.isInteger(score) || score < 0 || score > total) {
      return invalid('Kết quả trò chơi không hợp lệ.');
    }
    const gameType = body.gameType;
    if (typeof gameType !== 'string' || !gameTypePattern.test(gameType)) return invalid('Loại trò chơi không hợp lệ.');
    activity.score = score;
    activity.total = total;
    activity.metadata = { game_type: gameType };
    if (!activity.title) activity.title = 'Trò chơi ôn tập';
  }

  return { activity };
}

const ACTIVITY_LABELS = {
  lesson_view: 'Xem bài học',
  lesson_complete: 'Hoàn thành bài học',
  quiz_attempt: 'Luyện tập',
  assignment_submit: 'Nộp bài tập',
  game_play: 'Chơi trò chơi ôn tập',
  ai_chat: 'Hỏi trợ lý học tập'
};

// Dạng gửi cho phụ huynh: chỉ những trường cần hiển thị.
function toTimelineItem(row) {
  const percent = row.activity_type === 'assignment_submit'
    ? Number(row.metadata?.percent)
    : Number(row.total) > 0 ? Math.round((Number(row.score) / Number(row.total)) * 100) : null;
  return {
    id: row.id,
    type: row.activity_type,
    label: ACTIVITY_LABELS[row.activity_type] || 'Hoạt động',
    title: row.title || '',
    lesson_id: row.lesson_id,
    source_id: row.source_id,
    duration_seconds: row.duration_seconds,
    score: row.score === null || row.score === undefined ? null : Number(row.score),
    total: row.total === null || row.total === undefined ? null : Number(row.total),
    percent: Number.isFinite(percent) ? Math.round(percent) : null,
    created_at: row.created_at
  };
}

module.exports = {
  normalizeClientActivity,
  toTimelineItem,
  ACTIVITY_LABELS,
  MIN_LESSON_VIEW_SECONDS,
  MAX_DURATION_SECONDS
};
