const adminAuditLogModel = require('../models/adminAuditLogModel');
const { publicErrorMessage } = require('../services/publicError');

async function list(req, res) {
  const requestedLimit = Number.parseInt(req.query.limit, 10);
  const limit = Number.isFinite(requestedLimit) ? Math.min(Math.max(requestedLimit, 1), 200) : 100;
  const { from, to, action, decision } = req.query;
  const validDate = (value) => {
    if (typeof value !== 'string') return false;
    if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
      const parsed = new Date(`${value}T00:00:00.000Z`);
      return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
    }
    return /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/.test(value)
      && !Number.isNaN(new Date(value).getTime());
  };
  if ((from && !validDate(from)) || (to && !validDate(to))) {
    return res.status(400).json({ error: 'Khoảng thời gian lọc nhật ký không hợp lệ.' });
  }
  if (from && to && new Date(from).getTime() > new Date(to).getTime()) {
    return res.status(400).json({ error: 'Ngày bắt đầu phải trước hoặc bằng ngày kết thúc.' });
  }
  if (decision && !['permitted', 'denied'].includes(decision)) {
    return res.status(400).json({ error: 'Kết quả lọc nhật ký không hợp lệ.' });
  }
  if (action && (typeof action !== 'string' || action.length > 80)) {
    return res.status(400).json({ error: 'Thao tác lọc nhật ký không hợp lệ.' });
  }
  try {
    res.set('Cache-Control', 'no-store');
    return res.json({ logs: await adminAuditLogModel.list({ limit, from, to, action, decision }) });
  } catch (error) {
    console.error('Could not load admin audit logs:', error);
    if (error.code === 'ADMIN_AUDIT_TABLE_MISSING') {
      return res.status(503).json({
        error: 'Chưa tìm thấy bảng admin_audit_logs. Trong Supabase SQL Editor, chạy lần lượt supabase/049_admin_audit_logs.sql và supabase/050_admin_audit_log_decisions.sql, sau đó tải lại trang.'
      });
    }
    return res.status(503).json({ error: publicErrorMessage(error, 'Không thể tải nhật ký quản trị.') });
  }
}

module.exports = { list };
