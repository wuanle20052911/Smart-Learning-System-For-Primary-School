const messageModel = require('../models/messageModel');

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const viewerOf = (req) => ({ id: req.user.id, role: req.profile?.role });

function parentOrTeacher(req, res, next) {
  if (!['parent', 'teacher'].includes(req.profile?.role)) {
    return res.status(403).json({ error: 'Tin nhắn chỉ dành cho phụ huynh và giáo viên.' });
  }
  return next();
}

function studentOrTeacher(req, res, next) {
  if (!['student', 'teacher'].includes(req.profile?.role)) {
    return res.status(403).json({ error: 'Tin nhắn học sinh–giáo viên chỉ dành cho học sinh và giáo viên.' });
  }
  return next();
}

function anyMessagingRole(req, res, next) {
  if (!['parent', 'student', 'teacher'].includes(req.profile?.role)) {
    return res.status(403).json({ error: 'Tin nhắn chỉ dành cho học sinh, phụ huynh và giáo viên.' });
  }
  return next();
}

const MIGRATION_HINT = 'Quản trị viên cần chạy migration tin nhắn trong thư mục supabase: 042_parent_teacher_messages.sql và 054_message_attachments_voice.sql (phụ huynh–giáo viên), 057_student_teacher_messages.sql (học sinh–giáo viên).';

function handleError(res, error, fallback) {
  if (error.code === 'FORBIDDEN') return res.status(403).json({ error: error.message });
  if (error.code === 'INVALID_MESSAGE') return res.status(400).json({ error: error.message });
  if (error.code === 'INVALID_ATTACHMENT') return res.status(400).json({ error: error.message });
  if (['42703', 'PGRST204'].includes(error.code)) {
    console.error('Message attachment schema missing:', error);
    return res.status(503).json({ error: MIGRATION_HINT });
  }
  if (['42P01', 'PGRST205'].includes(error.code)) {
    console.error('Messaging table missing:', error);
    return res.status(503).json({ error: MIGRATION_HINT });
  }
  if (error.statusCode === '404' && /bucket/i.test(error.message || '')) {
    console.error('Message attachment bucket missing:', error);
    return res.status(503).json({ error: MIGRATION_HINT });
  }
  console.error(fallback, error);
  return res.status(500).json({ error: fallback });
}

function validIds(req, res) {
  const { studentId } = req.params;
  const otherId = req.params.otherId ?? req.params.teacherId;
  if (!uuidPattern.test(studentId) || !uuidPattern.test(otherId)) {
    res.status(400).json({ error: 'Cuộc trò chuyện không hợp lệ.' });
    return false;
  }
  return true;
}

async function threads(req, res) {
  res.set('Cache-Control', 'no-store');
  try {
    return res.json({ threads: await messageModel.listThreads(viewerOf(req)) });
  } catch (error) {
    return handleError(res, error, 'Không thể tải danh sách tin nhắn.');
  }
}

async function unread(req, res) {
  res.set('Cache-Control', 'no-store');
  try {
    return res.json({ unread: await messageModel.countUnread(viewerOf(req)) });
  } catch (error) {
    return handleError(res, error, 'Không thể tải số tin nhắn chưa đọc.');
  }
}

async function thread(req, res) {
  res.set('Cache-Control', 'no-store');
  if (!validIds(req, res)) return undefined;
  const { after } = req.query;
  if (after !== undefined && (typeof after !== 'string' || Number.isNaN(Date.parse(after)))) {
    return res.status(400).json({ error: 'Mốc thời gian không hợp lệ.' });
  }
  try {
    if (after) {
      return res.json(await messageModel.getThreadUpdates(viewerOf(req), req.params.studentId, req.params.otherId, new Date(after).toISOString()));
    }
    return res.json(await messageModel.getThread(viewerOf(req), req.params.studentId, req.params.otherId));
  } catch (error) {
    return handleError(res, error, 'Không thể tải cuộc trò chuyện.');
  }
}

async function send(req, res) {
  if (!validIds(req, res)) return undefined;
  try {
    const message = await messageModel.sendMessage(
      viewerOf(req),
      req.params.studentId,
      req.params.otherId,
      req.body?.body,
      req.body?.attachment
    );
    return res.status(201).json({ message });
  } catch (error) {
    return handleError(res, error, 'Không thể gửi tin nhắn.');
  }
}

function validAfter(req, res) {
  const { after } = req.query;
  if (after !== undefined && (typeof after !== 'string' || Number.isNaN(Date.parse(after)))) {
    res.status(400).json({ error: 'Mốc thời gian không hợp lệ.' });
    return false;
  }
  return true;
}

async function studentThread(req, res) {
  res.set('Cache-Control', 'no-store');
  if (!validIds(req, res) || !validAfter(req, res)) return undefined;
  const { studentId, teacherId } = req.params;
  const { after } = req.query;
  try {
    if (after) {
      return res.json(await messageModel.getStudentThreadUpdates(viewerOf(req), studentId, teacherId, new Date(after).toISOString()));
    }
    return res.json(await messageModel.getStudentThread(viewerOf(req), studentId, teacherId));
  } catch (error) {
    return handleError(res, error, 'Không thể tải cuộc trò chuyện.');
  }
}

async function sendStudent(req, res) {
  if (!validIds(req, res)) return undefined;
  try {
    const message = await messageModel.sendStudentMessage(
      viewerOf(req),
      req.params.studentId,
      req.params.teacherId,
      req.body?.body,
      req.body?.attachment
    );
    return res.status(201).json({ message });
  } catch (error) {
    return handleError(res, error, 'Không thể gửi tin nhắn.');
  }
}

module.exports = {
  parentOrTeacher, studentOrTeacher, anyMessagingRole, threads, unread, thread, send,
  studentThread, sendStudent
};
