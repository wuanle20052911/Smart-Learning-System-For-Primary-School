const messageModel = require('../models/messageModel');

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const viewerOf = (req) => ({ id: req.user.id, role: req.profile?.role });

function parentOrTeacher(req, res, next) {
  if (!['parent', 'teacher'].includes(req.profile?.role)) {
    return res.status(403).json({ error: 'Tin nhắn chỉ dành cho phụ huynh và giáo viên.' });
  }
  return next();
}

function parentOrStudent(req, res, next) {
  if (!['parent', 'student'].includes(req.profile?.role)) {
    return res.status(403).json({ error: 'Tin nhắn gia đình chỉ dành cho phụ huynh và học sinh.' });
  }
  return next();
}

function handleError(res, error, fallback) {
  if (error.code === 'FORBIDDEN') return res.status(403).json({ error: error.message });
  if (error.code === 'INVALID_MESSAGE') return res.status(400).json({ error: error.message });
  if (error.code === 'INVALID_ATTACHMENT') return res.status(400).json({ error: error.message });
  if (['42703', 'PGRST204'].includes(error.code)) {
    console.error('Message attachment schema missing:', error);
    return res.status(503).json({ error: 'Quản trị viên cần chạy migration supabase/054_message_attachments_voice.sql cho chat giáo viên–phụ huynh và supabase/053_parent_student_message_attachments.sql cho chat gia đình.' });
  }
  if (['42P01', 'PGRST205'].includes(error.code)) {
    console.error('Messaging table missing:', error);
    return res.status(503).json({ error: 'Quản trị viên cần chạy migration tin nhắn phù hợp trong thư mục supabase (042_parent_teacher_messages.sql hoặc 052_parent_student_messages.sql).' });
  }
  if (error.statusCode === '404' && /bucket/i.test(error.message || '')) {
    console.error('Message attachment bucket missing:', error);
    return res.status(503).json({ error: 'Quản trị viên cần chạy migration supabase/054_message_attachments_voice.sql cho chat giáo viên–phụ huynh và supabase/053_parent_student_message_attachments.sql cho chat gia đình.' });
  }
  console.error(fallback, error);
  return res.status(500).json({ error: fallback });
}

function validIds(req, res) {
  const { studentId, otherId } = req.params;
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

async function familyThreads(req, res) {
  res.set('Cache-Control', 'no-store');
  try {
    return res.json({ threads: await messageModel.listFamilyThreads(viewerOf(req)) });
  } catch (error) {
    return handleError(res, error, 'Không thể tải danh sách tin nhắn gia đình.');
  }
}

async function familyUnread(req, res) {
  res.set('Cache-Control', 'no-store');
  try {
    return res.json({ unread: await messageModel.countFamilyUnread(viewerOf(req)) });
  } catch (error) {
    return handleError(res, error, 'Không thể tải số tin nhắn gia đình chưa đọc.');
  }
}

async function familyThread(req, res) {
  res.set('Cache-Control', 'no-store');
  if (!validIds(req, res)) return undefined;
  try {
    return res.json(await messageModel.getFamilyThread(viewerOf(req), req.params.studentId, req.params.otherId));
  } catch (error) {
    return handleError(res, error, 'Không thể tải cuộc trò chuyện gia đình.');
  }
}

async function sendFamily(req, res) {
  if (!validIds(req, res)) return undefined;
  try {
    const message = await messageModel.sendFamilyMessage(
      viewerOf(req),
      req.params.studentId,
      req.params.otherId,
      req.body?.body,
      req.body?.attachment
    );
    return res.status(201).json({ message });
  } catch (error) {
    return handleError(res, error, 'Không thể gửi tin nhắn gia đình.');
  }
}

module.exports = {
  parentOrTeacher, parentOrStudent, threads, unread, thread, send,
  familyThreads, familyUnread, familyThread, sendFamily
};
