const test = require('node:test');
const assert = require('node:assert/strict');
const adminAuditLogModel = require('../models/adminAuditLogModel');
const { list } = require('../controllers/adminAuditController');

function createResponse() {
  return {
    statusCode: 200,
    set() { return this; },
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; }
  };
}

test('audit log listing applies bounded limits and validated filters', async (t) => {
  const originalList = adminAuditLogModel.list;
  t.after(() => { adminAuditLogModel.list = originalList; });
  let receivedFilters;
  adminAuditLogModel.list = async (filters) => {
    receivedFilters = filters;
    return [{ id: 1 }];
  };

  const res = createResponse();
  await list({
    query: {
      limit: '500',
      from: '2026-01-01',
      to: '2026-01-31',
      action: 'access.denied',
      decision: 'denied'
    }
  }, res);

  assert.deepEqual(receivedFilters, {
    limit: 200,
    from: '2026-01-01',
    to: '2026-01-31',
    action: 'access.denied',
    decision: 'denied'
  });
  assert.deepEqual(res.body.logs, [{ id: 1 }]);
});

test('audit log listing rejects invalid dates and reversed ranges without querying storage', async (t) => {
  const originalList = adminAuditLogModel.list;
  t.after(() => { adminAuditLogModel.list = originalList; });
  adminAuditLogModel.list = async () => {
    assert.fail('invalid filters must not query the audit log table');
  };

  const invalidDate = createResponse();
  await list({ query: { from: '2026-02-31' } }, invalidDate);
  assert.equal(invalidDate.statusCode, 400);

  const reversedRange = createResponse();
  await list({ query: { from: '2026-02-02', to: '2026-02-01' } }, reversedRange);
  assert.equal(reversedRange.statusCode, 400);
});

test('audit log listing explains how to install the missing Supabase table', async (t) => {
  const originalList = adminAuditLogModel.list;
  t.after(() => { adminAuditLogModel.list = originalList; });
  adminAuditLogModel.list = async () => {
    const error = new Error('schema cache does not include admin_audit_logs');
    error.code = 'ADMIN_AUDIT_TABLE_MISSING';
    throw error;
  };

  const res = createResponse();
  await list({ query: {} }, res);

  assert.equal(res.statusCode, 503);
  assert.match(res.body.error, /049_admin_audit_logs\.sql/);
  assert.match(res.body.error, /050_admin_audit_log_decisions\.sql/);
});
