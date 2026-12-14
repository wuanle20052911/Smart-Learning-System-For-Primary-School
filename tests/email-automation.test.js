const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');

const tables = {
  assignments: [
    { id: 'a1', title: 'Phép cộng', due_at: null, class_id: 'c1', target_student_id: null, published: true },
    { id: 'a2', title: 'Phép trừ', due_at: null, class_id: 'c1', target_student_id: null, published: true },
    { id: 'a3', title: 'Bài riêng', due_at: null, class_id: 'c2', target_student_id: 's3', published: true }
  ],
  assignment_submissions: [{ assignment_id: 'a1', student_id: 's1' }],
  class_members: [
    { class_id: 'c1', student_id: 's1' },
    { class_id: 'c1', student_id: 's2' },
    { class_id: 'c2', student_id: 's3' }
  ],
  parent_student_links: [
    { parent_id: 'p1', student_id: 's1' },
    { parent_id: 'p2', student_id: 's2' },
    { parent_id: 'p3', student_id: 's2' }
  ],
  users: [
    { id: 's1', full_name: 'Bé An', email: null },
    { id: 's2', full_name: 'Bé Bình', email: null },
    { id: 's3', full_name: 'Bé Chi', email: null },
    { id: 'p1', full_name: 'Mẹ An', email: 'p1@example.test' },
    { id: 'p2', full_name: 'Bố Bình', email: 'p2@example.test' },
    { id: 'p3', full_name: 'Mẹ Bình', email: null }
  ]
};

const queries = [];
const client = {
  from(table) {
    const filters = [];
    const query = {
      select() { return query; },
      eq(field, value) { filters.push((row) => row[field] === value); return query; },
      in(field, values) { filters.push((row) => values.includes(row[field])); return query; },
      then(resolve, reject) {
        queries.push(table);
        const data = (tables[table] || []).filter((row) => filters.every((filter) => filter(row)));
        return Promise.resolve({ data, error: null }).then(resolve, reject);
      }
    };
    return query;
  }
};

const emails = [];
function mockModule(relativePath, exports) {
  const file = require.resolve(path.join('..', relativePath));
  require.cache[file] = { id: file, filename: file, loaded: true, exports };
}
mockModule('models/supabaseAdminClient', { getSupabaseAdminClient: () => client });
mockModule('services/emailNotification', {
  notifyNewAssignment: async () => ({ sent: true }),
  notifyLearningReport: async () => ({ sent: true }),
  notifyIncompleteAssignment: async (payload) => { emails.push(payload); return { sent: true }; }
});

const { sendIncompleteAssignmentReminders } = require('../services/emailAutomation');

test('reminds every parent of unsubmitted work with a fixed number of queries', async () => {
  const result = await sendIncompleteAssignmentReminders();

  // s1 đã nộp a1 nên chỉ còn a2; s2 chưa nộp a1, a2; s3 chưa nộp a3 nhưng không có phụ huynh.
  assert.deepEqual(emails.map((email) => `${email.parentEmail}:${email.title}`).sort(), [
    'p1@example.test:Phép trừ',
    'p2@example.test:Phép cộng',
    'p2@example.test:Phép trừ'
  ]);
  assert.equal(emails.find((email) => email.parentEmail === 'p1@example.test').studentName, 'Bé An');
  // Mỗi bài của s2 bỏ qua một phụ huynh không có email; s3 bị bỏ qua vì chưa liên kết phụ huynh.
  assert.deepEqual(result, { sent: 3, skipped: 3 });
  assert.deepEqual(queries.sort(), ['assignment_submissions', 'assignments', 'class_members', 'parent_student_links', 'users']);
});
