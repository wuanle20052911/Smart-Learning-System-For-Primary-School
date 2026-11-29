const { getSupabaseAdminClient } = require('./supabaseAdminClient');

function isMissingAuditTable(error) {
  return ['PGRST205', '42P01', 'PGRST204', '42703'].includes(error?.code)
    || /admin_audit_logs.*(?:schema cache|does not exist)|(?:schema cache|does not exist).*admin_audit_logs/i.test(error?.message || '');
}

async function create(entry) {
  const { error } = await getSupabaseAdminClient()
    .from('admin_audit_logs')
    .insert(entry);
  if (error) {
    const auditError = new Error(`Không thể ghi nhật ký quản trị: ${error.message}`);
    auditError.code = isMissingAuditTable(error) ? 'ADMIN_AUDIT_TABLE_MISSING' : error.code;
    throw auditError;
  }
}

async function list({ limit = 100, from, to, action, decision } = {}) {
  let query = getSupabaseAdminClient()
    .from('admin_audit_logs')
    .select('id, actor_id, actor_name, actor_email, action, target_type, target_id, details, decision, created_at')
    .order('created_at', { ascending: false })
    .limit(limit);
  if (from) query = query.gte('created_at', /^\d{4}-\d{2}-\d{2}$/.test(from) ? `${from}T00:00:00.000Z` : from);
  if (to) query = query.lte('created_at', /^\d{4}-\d{2}-\d{2}$/.test(to) ? `${to}T23:59:59.999Z` : to);
  if (action) query = query.eq('action', action);
  if (decision) query = query.eq('decision', decision);
  const { data, error } = await query;
  if (error) {
    const auditError = new Error(`Không thể tải nhật ký quản trị: ${error.message}`);
    auditError.code = isMissingAuditTable(error) ? 'ADMIN_AUDIT_TABLE_MISSING' : error.code;
    throw auditError;
  }
  return data || [];
}

module.exports = { create, list, isMissingAuditTable };
