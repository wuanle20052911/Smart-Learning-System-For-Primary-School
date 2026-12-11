const { getSupabaseAdminClient } = require('./supabaseAdminClient');

function isMissingErrorLogTable(error) {
  return ['PGRST205', '42P01', 'PGRST204', '42703'].includes(error?.code)
    || /app_error_logs.*(?:schema cache|does not exist)|(?:schema cache|does not exist).*app_error_logs/i.test(error?.message || '');
}

function toModelError(error, action) {
  const modelError = new Error(`Không thể ${action} nhật ký lỗi: ${error.message}`);
  modelError.code = isMissingErrorLogTable(error) ? 'ERROR_LOG_TABLE_MISSING' : error.code;
  return modelError;
}

async function create(entry) {
  const { error } = await getSupabaseAdminClient().from('app_error_logs').insert(entry);
  if (error) throw toModelError(error, 'ghi');
}

async function list({ limit = 100, from, to, source } = {}) {
  let query = getSupabaseAdminClient()
    .from('app_error_logs')
    .select('id, source, status, method, path, user_id, user_name, user_email, user_role, message, detail, created_at')
    .order('created_at', { ascending: false })
    .limit(limit);
  if (from) query = query.gte('created_at', from);
  if (to) query = query.lte('created_at', to);
  if (source) query = query.eq('source', source);
  const { data, error } = await query;
  if (error) throw toModelError(error, 'tải');
  return data || [];
}

module.exports = { create, list, isMissingErrorLogTable };
