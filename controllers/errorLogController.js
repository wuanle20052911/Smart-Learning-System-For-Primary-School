const errorLogModel = require('../models/errorLogModel');
const { recordErrorLog } = require('../services/errorLog');
const { publicErrorMessage } = require('../services/publicError');

const ISO_TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/;
const CLIENT_REPORTS_PER_MINUTE = 10;
const clientReports = new Map();

async function list(req, res) {
  const requestedLimit = Number.parseInt(req.query.limit, 10);
  const limit = Number.isFinite(requestedLimit) ? Math.min(Math.max(requestedLimit, 1), 200) : 100;
  const { from, to, source } = req.query;
  const validTime = (value) => typeof value === 'string' && ISO_TIME.test(value) && !Number.isNaN(new Date(value).getTime());
  if ((from && !validTime(from)) || (to && !validTime(to))) {
    return res.status(400).json({ error: 'Khoảng thời gian lọc nhật ký lỗi không hợp lệ.' });
  }
  if (from && to && new Date(from).getTime() > new Date(to).getTime()) {
    return res.status(400).json({ error: 'Ngày bắt đầu phải trước hoặc bằng ngày kết thúc.' });
  }
  if (source && !['server', 'client'].includes(source)) {
    return res.status(400).json({ error: 'Nguồn lỗi không hợp lệ.' });
  }
  try {
    res.set('Cache-Control', 'no-store');
    return res.json({ logs: await errorLogModel.list({ limit, from, to, source }) });
  } catch (error) {
    if (error.code === 'ERROR_LOG_TABLE_MISSING') {
      return res.status(503).json({
        error: 'Chưa có bảng nhật ký lỗi. Trong Supabase SQL Editor, chạy supabase/058_app_error_logs.sql rồi tải lại trang.'
      });
    }
    return res.status(503).json({ error: publicErrorMessage(error, 'Không thể tải nhật ký lỗi.') });
  }
}

function allowClientReport(userId, now = Date.now()) {
  const recent = (clientReports.get(userId) || []).filter((time) => now - time < 60 * 1000);
  if (recent.length >= CLIENT_REPORTS_PER_MINUTE) {
    clientReports.set(userId, recent);
    return false;
  }
  recent.push(now);
  clientReports.set(userId, recent);
  return true;
}

// Giao diện báo về khi một màn hình bị sập (ErrorBoundary) để admin thấy trong nhật ký lỗi.
async function reportClient(req, res) {
  const { message, detail, page } = req.body || {};
  if (typeof message !== 'string' || !message.trim()) {
    return res.status(400).json({ error: 'Thiếu nội dung lỗi.' });
  }
  if (!allowClientReport(req.user.id)) return res.status(202).json({ recorded: false });
  await recordErrorLog({
    source: 'client',
    method: 'UI',
    path: typeof page === 'string' ? page : '',
    user: req.user,
    profile: req.profile,
    message: 'Màn hình gặp lỗi và phải hiện trang báo lỗi.',
    detail: [message, typeof detail === 'string' ? detail : ''].filter(Boolean).join('\n')
  });
  return res.status(202).json({ recorded: true });
}

module.exports = { list, reportClient, allowClientReport };
