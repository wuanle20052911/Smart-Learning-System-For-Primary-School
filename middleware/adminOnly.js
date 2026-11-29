const { recordAdminAction } = require('../services/adminAudit');

async function adminOnly(req, res, next) {
  if (req.profile?.role !== 'admin') {
    try {
      await recordAdminAction(req, {
        action: 'access.denied',
        decision: 'denied',
        target_type: 'api',
        target_id: `${req.method} ${req.path}`,
        details: { method: req.method, path: req.path, role: req.profile?.role || 'unknown' }
      });
    } catch (error) {
      console.error('Could not write denied admin access audit log:', error);
      return res.status(403).json({
        error: error.code === 'ADMIN_AUDIT_TABLE_MISSING'
          ? 'Chỉ quản trị viên mới có quyền thực hiện thao tác này. Chưa có bảng audit log; hãy chạy các migration 049 và 050.'
          : 'Chỉ quản trị viên mới có quyền thực hiện thao tác này. Hệ thống chưa ghi được nhật ký truy cập.'
      });
    }
    return res.status(403).json({ error: 'Chỉ quản trị viên mới có quyền thực hiện thao tác này.' });
  }
  return next();
}

module.exports = adminOnly;
