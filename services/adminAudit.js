const adminAuditLogModel = require('../models/adminAuditLogModel');

function auditWriteFailureMessage(error) {
  if (error.code === 'ADMIN_AUDIT_TABLE_MISSING') {
    return 'Chưa có bảng nhật ký. Chạy supabase/049_admin_audit_logs.sql và supabase/050_admin_audit_log_decisions.sql trong Supabase SQL Editor.';
  }
  return 'Thao tác đã hoàn tất nhưng không thể ghi nhật ký kiểm toán. Vui lòng liên hệ quản trị hệ thống.';
}

async function recordAdminAction(req, entry) {
  await adminAuditLogModel.create({
    actor_id: req.user.id,
    actor_name: req.profile?.full_name || '',
    actor_email: req.profile?.email || req.user.email || '',
    decision: 'permitted',
    ...entry
  });
}

async function recordAdminActionOrRespond(req, res, entry) {
  try {
    await recordAdminAction(req, entry);
    return true;
  } catch (error) {
    console.error('Could not write admin audit log:', error);
    res.status(503).json({ error: auditWriteFailureMessage(error) });
    return false;
  }
}

module.exports = { recordAdminAction, recordAdminActionOrRespond };
