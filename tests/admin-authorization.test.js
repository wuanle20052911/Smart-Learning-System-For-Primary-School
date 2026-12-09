const test = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const adminAuditLogModel = require('../models/adminAuditLogModel');

test('non-admin users are denied by every admin API route', async (t) => {
  const originalAuditCreate = adminAuditLogModel.create;
  const auditEntries = [];
  adminAuditLogModel.create = async (entry) => { auditEntries.push(entry); };
  const authPath = require.resolve('../middleware/requireAuth');
  const originalRequireAuth = require(authPath);
  require.cache[authPath].exports = (req, res, next) => {
    req.profile = { role: req.get('x-test-role') || 'teacher' };
    req.user = { id: 'test-user', email: 'test@example.com' };
    req.accessToken = 'test-token';
    return next();
  };

  const app = express();
  app.use(express.json());
  app.use('/api/admin', require('../routes/adminRoutes'));
  app.use('/api/auth', require('../routes/authRoutes'));
  app.use('/api/catalog', require('../routes/catalogRoutes'));
  app.use('/api/parents', require('../routes/parentRoutes'));
  require.cache[authPath].exports = originalRequireAuth;
  assert.equal(require(authPath), originalRequireAuth);

  const server = await new Promise((resolve) => {
    const listeningServer = app.listen(0, '127.0.0.1', () => resolve(listeningServer));
  });
  t.after(async () => {
    await new Promise((resolve) => server.close(resolve));
    adminAuditLogModel.create = originalAuditCreate;
  });

  const protectedRoutes = [
    ['GET', '/api/admin/ai-settings'],
    ['PUT', '/api/admin/ai-settings'],
    ['GET', '/api/admin/audit-logs'],
    ['GET', '/api/admin/ai-usage'],
    ['GET', '/api/admin/ai-usage/stream'],
    ['POST', '/api/admin/agent/chat'],
    ['POST', '/api/auth/teachers'],
    ['GET', '/api/auth/users'],
    ['PATCH', '/api/auth/users/user-id/status'],
    ['POST', '/api/catalog/classes'],
    ['PUT', '/api/catalog/classes/class-id'],
    ['POST', '/api/catalog/classes/members'],
    ['GET', '/api/catalog/management/classes/class-id/students'],
    ['DELETE', '/api/catalog/management/classes/class-id/students/student-id'],
    ['POST', '/api/catalog/management/subjects'],
    ['PUT', '/api/catalog/management/subjects/subject-id'],
    ['DELETE', '/api/catalog/management/subjects/subject-id'],
    ['GET', '/api/catalog/management/options'],
    ['GET', '/api/parents/links'],
    ['POST', '/api/parents/links'],
    ['DELETE', '/api/parents/links/parent-id/student-id']
  ];

  for (const role of ['teacher', 'student', 'parent']) {
    for (const [method, path] of protectedRoutes) {
      const response = await fetch(`http://127.0.0.1:${server.address().port}${path}`, {
        method,
        headers: {
          'x-test-role': role,
          ...(method === 'POST' || method === 'PUT' ? { 'content-type': 'application/json' } : {})
        },
        ...(method === 'POST' || method === 'PUT' ? { body: '{}' } : {})
      });
      assert.equal(response.status, 403, `${role} should be denied ${method} ${path}`);
    }
  }
  assert.equal(auditEntries.length, protectedRoutes.length * 3);
  assert.ok(auditEntries.every((entry) => entry.action === 'access.denied' && entry.decision === 'denied'));
});
