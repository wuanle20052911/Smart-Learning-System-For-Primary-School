const test = require('node:test');
const assert = require('node:assert/strict');
const { buildTeacherRiskStudents, shouldNotifyParent } = require('../services/riskAssessment');
const { sendLearningRiskAlerts } = require('../services/riskNotification');
const { buildChildInsights } = require('../services/parentInsights');

const DAY = 24 * 60 * 60 * 1000;
const NOW = Date.parse('2026-12-10T08:00:00Z');

const attempt = (studentId, percent, daysAgo) => ({
  id: `${studentId}-${daysAgo}`,
  student_id: studentId,
  student_name: `Học sinh ${studentId}`,
  score: percent,
  total: 100,
  created_at: new Date(NOW - daysAgo * DAY).toISOString()
});

test('shouldNotifyParent: new alert or escalation to Cao only', () => {
  assert.equal(shouldNotifyParent({ status: 'active', risk_level: 'Theo dõi', parent_notified_level: null }), true);
  assert.equal(shouldNotifyParent({ status: 'active', risk_level: 'Cao', parent_notified_level: 'Theo dõi' }), true);
  assert.equal(shouldNotifyParent({ status: 'active', risk_level: 'Cao', parent_notified_level: 'Cao' }), false);
  assert.equal(shouldNotifyParent({ status: 'active', risk_level: 'Theo dõi', parent_notified_level: 'Cao' }), false);
  assert.equal(shouldNotifyParent({ status: 'resolved', risk_level: 'Cao', parent_notified_level: null }), false);
});

test('buildTeacherRiskStudents flags a declining student and counts missed overdue work', () => {
  const students = buildTeacherRiskStudents({
    attempts: [attempt('a', 40, 1), attempt('a', 45, 2), attempt('a', 85, 5), attempt('a', 90, 6),
      attempt('b', 90, 1), attempt('b', 88, 2), attempt('b', 92, 3)],
    assignments: [
      { id: 'as1', class_id: 'c1', published: true, due_at: new Date(NOW - DAY).toISOString() },
      { id: 'as2', class_id: 'c1', published: true, due_at: new Date(NOW - 2 * DAY).toISOString() },
      { id: 'as3', class_id: 'c1', published: true, due_at: new Date(NOW + DAY).toISOString() }
    ],
    submissions: [{ assignment_id: 'as1', student_id: 'b' }, { assignment_id: 'as2', student_id: 'b' }],
    rosters: [['c1', [{ id: 'a', full_name: 'A' }, { id: 'b', full_name: 'B' }]]],
    now: NOW
  });
  const a = students.find((student) => student.student_id === 'a');
  const b = students.find((student) => student.student_id === 'b');
  assert.equal(students[0].student_id, 'a');
  assert.equal(a.risk, 'Cao');
  assert.equal(a.missedOverdueAssignments, 2);
  assert.ok(a.reasons.some((reason) => reason.includes('Điểm giảm')));
  assert.equal(b.risk, 'Ổn định');
});

function createMemoryDb(tables) {
  class Query {
    constructor(name) { this.name = name; this.filters = []; this.action = 'select'; }
    select() { return this; }
    eq(field, value) { this.filters.push((row) => row[field] === value); return this; }
    in(field, values) { this.filters.push((row) => values.includes(row[field])); return this; }
    gte(field, value) { this.filters.push((row) => row[field] >= value); return this; }
    range() { return this; }
    order() { return this; }
    limit() { return this; }
    single() { this.singleRow = true; return this; }
    maybeSingle() { this.singleRow = true; return this; }
    insert(payload) { this.action = 'insert'; this.payload = payload; return this; }
    update(payload) { this.action = 'update'; this.payload = payload; return this; }
    upsert(payload) { this.action = 'upsert'; this.payload = payload; return this; }
    then(resolve, reject) { return Promise.resolve(this.run()).then(resolve, reject); }
    run() {
      const rows = tables[this.name] || (tables[this.name] = []);
      if (this.action === 'insert') {
        for (const item of [].concat(this.payload)) {
          rows.push({ id: `alert-${rows.length + 1}`, status: 'active', first_seen_at: new Date(NOW).toISOString(), parent_notified_level: null, ...item });
        }
        return { data: null, error: null };
      }
      if (this.action === 'upsert') {
        for (const item of [].concat(this.payload)) {
          const existing = rows.find((row) => row.id === item.id);
          if (existing) Object.assign(existing, item);
          else rows.push({ status: 'active', parent_notified_level: null, ...item });
        }
        return { data: null, error: null };
      }
      const matched = rows.filter((row) => this.filters.every((filter) => filter(row)));
      if (this.action === 'update') matched.forEach((row) => Object.assign(row, this.payload));
      return { data: this.singleRow ? matched[0] || null : matched, error: null };
    }
  }
  return { tables, from: (name) => new Query(name) };
}

function seedDb() {
  return createMemoryDb({
    lessons: [{ id: 'l1', created_by: 't1' }],
    assignments: [],
    quiz_attempts: [attempt('s1', 30, 1), attempt('s1', 35, 2), attempt('s1', 40, 3)].map((row) => ({ ...row, lesson_id: 'l1' })),
    assignment_submissions: [],
    class_members: [],
    risk_alerts: [],
    parent_student_links: [{ parent_id: 'p1', student_id: 's1' }],
    users: [
      { id: 's1', full_name: 'Bé An', email: 's1@example.test' },
      { id: 'p1', full_name: 'Mẹ An', email: 'p1@example.test' },
      { id: 't1', full_name: 'Cô Lan', email: 't1@example.test' }
    ]
  });
}

test('sendLearningRiskAlerts emails the parent once per alert level', async () => {
  const db = seedDb();
  const emails = [];
  const notify = async (payload) => { emails.push(payload); return { sent: true }; };

  const first = await sendLearningRiskAlerts({ client: db, notify, now: NOW });
  assert.equal(first.sent, 1);
  assert.equal(emails[0].parentEmail, 'p1@example.test');
  assert.equal(emails[0].studentName, 'Bé An');
  assert.equal(emails[0].teacherName, 'Cô Lan');
  assert.equal(emails[0].riskLevel, 'Cao');
  assert.ok(emails[0].reasons.length >= 1);
  assert.equal(db.tables.risk_alerts[0].parent_notified_level, 'Cao');

  const second = await sendLearningRiskAlerts({ client: db, notify, now: NOW + DAY });
  assert.equal(second.sent, 0);
  assert.equal(emails.length, 1);
});

test('sendLearningRiskAlerts keeps the alert pending when no parent is linked or mail fails', async () => {
  const db = seedDb();
  db.tables.parent_student_links = [];
  const result = await sendLearningRiskAlerts({ client: db, notify: async () => ({ sent: true }), now: NOW });
  assert.equal(result.sent, 0);
  assert.equal(db.tables.risk_alerts[0].parent_notified_level, null);

  db.tables.parent_student_links = [{ parent_id: 'p1', student_id: 's1' }];
  const failed = await sendLearningRiskAlerts({ client: db, notify: async () => ({ sent: false, reason: 'not_configured' }), now: NOW });
  assert.equal(failed.sent, 0);
  assert.equal(db.tables.risk_alerts[0].parent_notified_level, null);
});

test('sendLearningRiskAlerts flags a once-active student who stopped studying', async () => {
  const db = seedDb();
  db.tables.quiz_attempts = [attempt('s1', 90, 20), attempt('s1', 92, 21), attempt('s1', 95, 22)].map((row) => ({ ...row, lesson_id: 'l1' }));
  db.tables.learning_activities = [16, 17, 18, 19, 20, 21].map((daysAgo) => ({
    student_id: 's1', activity_type: 'lesson_view', duration_seconds: 600,
    created_at: new Date(NOW - daysAgo * DAY).toISOString()
  }));
  const emails = [];
  await sendLearningRiskAlerts({ client: db, notify: async (payload) => { emails.push(payload); return { sent: true }; }, now: NOW });
  assert.equal(emails.length, 1);
  assert.equal(emails[0].riskLevel, 'Cao');
  assert.ok(emails[0].reasons.some((reason) => reason.includes('16 ngày')));
});

test('parent attention marks alerts first seen in the last 3 days as new', () => {
  const base = { student: { id: 's1' }, classes: [], assignments: [], submissions: [], attempts: [], now: NOW };
  const fresh = buildChildInsights({ ...base, alerts: [{ risk_level: 'Cao', reason: 'x', first_seen_at: new Date(NOW - DAY).toISOString(), last_seen_at: new Date(NOW).toISOString() }] });
  const old = buildChildInsights({ ...base, alerts: [{ risk_level: 'Cao', reason: 'x', first_seen_at: new Date(NOW - 5 * DAY).toISOString(), last_seen_at: new Date(NOW).toISOString() }] });
  assert.equal(fresh.attention.is_new, true);
  assert.equal(old.attention.is_new, false);
});
