const parentModel = require('../models/parentModel');
const { normalizeVietnameseMobilePhone } = require('../services/phoneNumber');
const { recordAdminActionOrRespond } = require('../services/adminAudit');
const adminOnly = require('../middleware/adminOnly');

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function parentOnly(req, res, next) {
  if (req.profile?.role !== 'parent') {
    return res.status(403).json({ error: 'Chức năng này chỉ dành cho phụ huynh.' });
  }
  return next();
}

function studentOnly(req, res, next) {
  if (req.profile?.role !== 'student') {
    return res.status(403).json({ error: 'Chức năng này chỉ dành cho học sinh.' });
  }
  return next();
}

async function dashboard(req, res) {
  res.set('Cache-Control', 'no-store');
  try {
    return res.json(await parentModel.getDashboard(req.user.id));
  } catch (error) {
    console.error('Could not load parent dashboard:', error);
    return res.status(500).json({ error: 'Không thể tải tiến độ học tập của con.' });
  }
}

async function listLinks(req, res) {
  res.set('Cache-Control', 'no-store');
  try {
    return res.json({ links: await parentModel.listLinks() });
  } catch (error) {
    console.error('Could not list parent student links:', error);
    return res.status(500).json({ error: 'Không thể tải danh sách liên kết phụ huynh–học sinh.' });
  }
}

async function createLink(req, res) {
  const parentId = req.body?.parent_id;
  const studentId = req.body?.student_id;
  if (typeof parentId !== 'string' || !uuidPattern.test(parentId)
    || typeof studentId !== 'string' || !uuidPattern.test(studentId)) {
    return res.status(400).json({ error: 'Tài khoản phụ huynh hoặc học sinh không hợp lệ.' });
  }
  try {
    const link = await parentModel.createLink(req.user.id, parentId, studentId);
    if (!await recordAdminActionOrRespond(req, res, {
      action: 'parent_student_link.created',
      target_type: 'parent_student_link',
      target_id: `${parentId}:${studentId}`,
      details: { parent_id: parentId, student_id: studentId }
    })) return;
    return res.status(201).json({ link });
  } catch (error) {
    if (error.code === 'LINK_EXISTS') return res.status(409).json({ error: error.message });
    if (error.code === 'INVALID_LINK') return res.status(400).json({ error: error.message });
    console.error('Could not create parent student link:', error);
    return res.status(500).json({ error: 'Không thể tạo liên kết phụ huynh–học sinh.' });
  }
}

async function removeLink(req, res) {
  const { parentId, studentId } = req.params;
  if (!uuidPattern.test(parentId) || !uuidPattern.test(studentId)) {
    return res.status(400).json({ error: 'Tài khoản phụ huynh hoặc học sinh không hợp lệ.' });
  }
  try {
    const link = await parentModel.removeLink(parentId, studentId);
    if (!await recordAdminActionOrRespond(req, res, {
      action: 'parent_student_link.removed',
      target_type: 'parent_student_link',
      target_id: `${parentId}:${studentId}`,
      details: { parent_id: parentId, student_id: studentId }
    })) return;
    return res.json({ link });
  } catch (error) {
    if (error.code === 'LINK_NOT_FOUND') return res.status(404).json({ error: error.message });
    console.error('Could not remove parent student link:', error);
    return res.status(500).json({ error: 'Không thể gỡ liên kết phụ huynh–học sinh.' });
  }
}

async function incomingRequests(req, res) {
  res.set('Cache-Control', 'no-store');
  try {
    return res.json({ requests: await parentModel.getIncomingRequests(req.user.id) });
  } catch (error) {
    console.error('Could not load parent link requests:', error);
    return res.status(500).json({ error: 'Không thể tải yêu cầu liên kết phụ huynh–học sinh.' });
  }
}

async function myRequests(req, res) {
  res.set('Cache-Control', 'no-store');
  try {
    return res.json({ requests: await parentModel.getStudentRequests(req.user.id) });
  } catch (error) {
    console.error('Could not load student parent link requests:', error);
    return res.status(500).json({ error: 'Không thể tải trạng thái yêu cầu liên kết.' });
  }
}

async function createRequest(req, res) {
  const phoneNumber = normalizeVietnameseMobilePhone(req.body?.phoneNumber);
  if (!phoneNumber) {
    return res.status(400).json({ error: 'Vui lòng nhập số di động Việt Nam hợp lệ.' });
  }
  try {
    const request = await parentModel.createLinkRequest(req.user.id, phoneNumber);
    return res.status(201).json({ request, message: 'Đã gửi yêu cầu. Phụ huynh có thể xác nhận trong tài khoản.' });
  } catch (error) {
    if (error.code === 'PARENT_NOT_FOUND') {
      return res.status(404).json({ error: 'Chưa tìm thấy tài khoản phụ huynh có số này. Hãy nhờ phụ huynh cập nhật số điện thoại trong hồ sơ.' });
    }
    if (error.code === 'LINK_EXISTS' || error.code === 'REQUEST_EXISTS') {
      return res.status(409).json({ error: error.message });
    }
    console.error('Could not create parent link request:', error);
    return res.status(500).json({ error: 'Không thể gửi yêu cầu liên kết lúc này.' });
  }
}

async function respondToRequest(req, res) {
  const { requestId } = req.params;
  const action = req.body?.action;
  if (!uuidPattern.test(requestId)) return res.status(400).json({ error: 'Yêu cầu liên kết không hợp lệ.' });
  if (!['accept', 'reject'].includes(action)) return res.status(400).json({ error: 'Vui lòng chọn chấp nhận hoặc từ chối yêu cầu.' });
  try {
    return res.json({ request: await parentModel.respondToRequest(req.user.id, requestId, action) });
  } catch (error) {
    if (error.code === 'REQUEST_NOT_PENDING') return res.status(404).json({ error: 'Yêu cầu không tồn tại hoặc đã được xử lý.' });
    console.error('Could not respond to parent link request:', error);
    return res.status(500).json({ error: 'Không thể cập nhật yêu cầu liên kết.' });
  }
}

async function requestHistory(req, res) {
  res.set('Cache-Control', 'no-store');
  try {
    return res.json({ requests: await parentModel.getRequestHistory(req.user.id) });
  } catch (error) {
    console.error('Could not load parent request history:', error);
    return res.status(500).json({ error: 'Không thể tải lịch sử yêu cầu liên kết.' });
  }
}

async function unlinkChild(req, res) {
  const { studentId } = req.params;
  if (!uuidPattern.test(studentId)) return res.status(400).json({ error: 'Học sinh không hợp lệ.' });
  try {
    await parentModel.unlinkChild(req.user.id, studentId);
    return res.json({ ok: true });
  } catch (error) {
    if (error.code === 'LINK_NOT_FOUND') return res.status(404).json({ error: 'Không tìm thấy liên kết với học sinh này.' });
    console.error('Could not unlink child:', error);
    return res.status(500).json({ error: 'Không thể hủy liên kết lúc này.' });
  }
}

function reviewHandler(loadReview) {
  return async (req, res) => {
    res.set('Cache-Control', 'no-store');
    const { studentId, itemId } = req.params;
    if (!uuidPattern.test(studentId) || !uuidPattern.test(itemId)) {
      return res.status(400).json({ error: 'Yêu cầu xem bài làm không hợp lệ.' });
    }
    try {
      return res.json({ review: await loadReview(req.user.id, studentId, itemId) });
    } catch (error) {
      if (error.code === 'NOT_FOUND') return res.status(404).json({ error: error.message });
      console.error('Could not load parent answer review:', error);
      return res.status(500).json({ error: 'Không thể tải chi tiết bài làm của con.' });
    }
  };
}

async function activityTimeline(req, res) {
  res.set('Cache-Control', 'no-store');
  const { studentId } = req.params;
  if (!uuidPattern.test(studentId)) return res.status(400).json({ error: 'Học sinh không hợp lệ.' });
  const before = req.query.before ? String(req.query.before) : null;
  if (before && !Number.isFinite(Date.parse(before))) return res.status(400).json({ error: 'Mốc thời gian không hợp lệ.' });
  const limit = Math.min(50, Math.max(1, Number.parseInt(req.query.limit, 10) || 30));
  try {
    return res.json(await parentModel.getActivityTimeline(req.user.id, studentId, {
      before: before ? new Date(before).toISOString() : null,
      limit
    }));
  } catch (error) {
    if (error.code === 'NOT_FOUND') return res.status(404).json({ error: error.message });
    if (['42P01', 'PGRST205'].includes(error?.code)) {
      return res.status(503).json({ error: 'Nhật ký học tập chưa được bật. Quản trị viên cần chạy migration supabase/056_create_learning_activities.sql.' });
    }
    console.error('Could not load child activity timeline:', error);
    return res.status(500).json({ error: 'Không thể tải nhật ký học tập của con.' });
  }
}

const submissionReview = reviewHandler((...args) => parentModel.getSubmissionReview(...args));
const attemptReview = reviewHandler((...args) => parentModel.getAttemptReview(...args));

module.exports = {
  parentOnly, studentOnly, adminOnly, dashboard, submissionReview, attemptReview, activityTimeline, listLinks, createLink, removeLink,
  incomingRequests, requestHistory, unlinkChild, myRequests, createRequest, respondToRequest
};
