// Luồng gửi/nhận tin nhắn qua messageModel với một Supabase giả trong bộ nhớ:
// phụ huynh ↔ giáo viên và học sinh ↔ giáo viên.
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');

const ids = {
  parent: '11111111-1111-4111-8111-111111111111',
  student: '22222222-2222-4222-8222-222222222222',
  otherStudent: '33333333-3333-4333-8333-333333333333',
  teacher: '44444444-4444-4444-8444-444444444444',
  otherTeacher: '55555555-5555-4555-8555-555555555555',
  classA: '66666666-6666-4666-8666-666666666666',
  classB: '77777777-7777-4777-8777-777777777777'
};

const db = {
  users: [
    { id: ids.parent, full_name: 'Chị Lan', role: 'parent' },
    { id: ids.student, full_name: 'Nguyễn An', role: 'student' },
    { id: ids.otherStudent, full_name: 'Trần Bình', role: 'student' },
    { id: ids.teacher, full_name: 'Hoa', role: 'teacher' },
    { id: ids.otherTeacher, full_name: 'Tuấn', role: 'teacher' }
  ],
  classes: [
    { id: ids.classA, name: 'Lớp 4A', created_by: ids.teacher, assigned_teacher_id: null },
    { id: ids.classB, name: 'Lớp 4B', created_by: ids.otherTeacher, assigned_teacher_id: null }
  ],
  class_members: [
    { student_id: ids.student, class_id: ids.classA },
    { student_id: ids.otherStudent, class_id: ids.classB }
  ],
  parent_student_links: [{ parent_id: ids.parent, student_id: ids.student }],
  parent_teacher_messages: [],
  student_teacher_messages: []
};
const storage = [];
const emails = [];

let clock = Date.parse('2026-12-01T08:00:00Z');
const nextTime = () => new Date(clock += 1000).toISOString();

function query(table) {
  const filters = [];
  let mode = 'select';
  let payload;
  let single = false;
  let head = false;
  let order = null;
  let limit = Infinity;
  let range = null;
  const builder = {
    select(_fields, options = {}) { head = Boolean(options.head); return builder; },
    eq(column, value) { filters.push((row) => row[column] === value); return builder; },
    neq(column, value) { filters.push((row) => row[column] !== value); return builder; },
    is(column, value) { filters.push((row) => (row[column] ?? null) === value); return builder; },
    in(column, values) { filters.push((row) => values.includes(row[column])); return builder; },
    gte(column, value) { filters.push((row) => row[column] >= value); return builder; },
    or(expression) {
      const parts = expression.split(',').map((part) => part.split('.eq.'));
      filters.push((row) => parts.some(([column, value]) => row[column] === value));
      return builder;
    },
    order(column, { ascending = true } = {}) { order = { column, ascending }; return builder; },
    limit(count) { limit = count; return builder; },
    range(from, to) { range = [from, to]; return builder; },
    single() { single = true; return builder; },
    insert(row) { mode = 'insert'; payload = row; return builder; },
    update(values) { mode = 'update'; payload = values; return builder; },
    then(resolve, reject) { return Promise.resolve().then(run).then(resolve, reject); }
  };
  function run() {
    const rows = db[table];
    if (!rows) return { data: null, error: { code: '42P01', message: `missing ${table}` } };
    if (mode === 'insert') {
      const row = { read_at: null, created_at: nextTime(), ...payload };
      rows.push(row);
      return { data: { ...row }, error: null };
    }
    let matched = rows.filter((row) => filters.every((filter) => filter(row)));
    if (mode === 'update') {
      matched.forEach((row) => Object.assign(row, payload));
      return { data: null, error: null };
    }
    if (head) return { count: matched.length, error: null };
    if (order) {
      const { column, ascending } = order;
      matched = [...matched].sort((left, right) => (left[column] < right[column] ? -1 : left[column] > right[column] ? 1 : 0) * (ascending ? 1 : -1));
    }
    if (range) matched = matched.slice(range[0], range[1] + 1);
    matched = matched.slice(0, limit).map((row) => ({ ...row }));
    return { data: single ? matched[0] : matched, error: null };
  }
  return builder;
}

const fakeClient = {
  from: query,
  storage: {
    from: (bucket) => ({
      upload: async (filePath) => { storage.push(`${bucket}/${filePath}`); return { error: null }; },
      remove: async () => ({ error: null }),
      createSignedUrls: async (paths) => ({
        data: paths.map((filePath) => ({ path: filePath, signedUrl: `https://signed/${bucket}/${filePath}` })),
        error: null
      })
    })
  }
};

function stub(relative, exports) {
  const resolved = path.resolve(__dirname, relative);
  require.cache[resolved] = { id: resolved, filename: resolved, loaded: true, exports };
}
stub('../models/supabaseAdminClient.js', { getSupabaseAdminClient: () => fakeClient });
stub('../services/emailNotification.js', { notifyMessage: async (details) => { emails.push(details); return { sent: true }; } });

const messageModel = require('../models/messageModel');

const parent = { id: ids.parent, role: 'parent' };
const student = { id: ids.student, role: 'student' };
const teacher = { id: ids.teacher, role: 'teacher' };
const otherTeacher = { id: ids.otherTeacher, role: 'teacher' };
const otherStudent = { id: ids.otherStudent, role: 'student' };

const png = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10, 0]);

test('parents only see teacher conversations; students only see their class teachers', async () => {
  const parentThreads = await messageModel.listThreads(parent);
  assert.deepEqual(parentThreads.map((thread) => [thread.kind, thread.teacher.id]), [['parent', ids.teacher]]);

  const studentThreads = await messageModel.listThreads(student);
  assert.deepEqual(studentThreads.map((thread) => [thread.kind, thread.teacher.id]), [['student', ids.teacher]]);
  assert.equal(studentThreads[0].parent, undefined);
});

test('a teacher inbox lists both the parent and the student conversation', async () => {
  const threads = await messageModel.listThreads(teacher);
  assert.deepEqual(threads.map((thread) => thread.kind).sort(), ['parent', 'student']);
  const studentThread = threads.find((thread) => thread.kind === 'student');
  assert.equal(studentThread.student.id, ids.student);
  assert.deepEqual(studentThread.classes, ['Lớp 4A']);
});

test('student and teacher exchange messages, with unread counts and read receipts', async () => {
  const sent = await messageModel.sendStudentMessage(student, ids.student, ids.teacher, '  Em chào cô ạ  ');
  assert.equal(sent.body, 'Em chào cô ạ');
  assert.equal(sent.from_me, true);
  assert.equal(await messageModel.countUnread(teacher), 1);
  assert.equal(await messageModel.countUnread(student), 0);

  const inbox = await messageModel.listThreads(teacher);
  assert.equal(inbox[0].kind, 'student');
  assert.equal(inbox[0].unread, 1);
  assert.equal(inbox[0].last_message.body, 'Em chào cô ạ');

  const thread = await messageModel.getStudentThread(teacher, ids.student, ids.teacher);
  assert.deepEqual(thread.messages.map((message) => [message.body, message.from_me]), [['Em chào cô ạ', false]]);
  assert.equal(await messageModel.countUnread(teacher), 0, 'opening the thread marks it read');

  const after = thread.messages[0].created_at;
  const reply = await messageModel.sendStudentMessage(teacher, ids.student, ids.teacher, '', {
    name: 'bai-tap.png', type: 'image/png', size: png.length, base64: png.toString('base64')
  });
  assert.equal(reply.attachment.name, 'bai-tap.png');
  assert.ok(storage.includes(`student-teacher-chat-attachments/${ids.student}/${ids.teacher}/${reply.id}`));
  assert.equal(await messageModel.countUnread(student), 1);

  const update = await messageModel.getStudentThreadUpdates(student, ids.student, ids.teacher, after);
  const incoming = update.messages.find((message) => message.id === reply.id);
  assert.equal(incoming.from_me, false);
  assert.match(incoming.attachment.url, /^https:\/\/signed\/student-teacher-chat-attachments\//);
  assert.equal(update.latest_mine.id, sent.id);
  assert.ok(update.latest_mine.read_at, 'the teacher has read the student message');
  assert.equal(await messageModel.countUnread(student), 0);
  assert.equal(emails.length, 0, 'student chats do not send the parent–teacher email notification');
});

test('parent and teacher still exchange messages about the child', async () => {
  const sent = await messageModel.sendMessage(parent, ids.student, ids.teacher, 'Chào cô, con hôm nay học thế nào?');
  assert.equal(sent.from_me, true);
  assert.equal(await messageModel.countUnread(teacher), 1);
  assert.equal(emails.length, 1);

  const threads = await messageModel.listThreads(teacher);
  const parentThread = threads.find((thread) => thread.kind === 'parent');
  assert.equal(parentThread.unread, 1);
  assert.equal(threads[0], parentThread, 'latest activity first');

  const thread = await messageModel.getThread(teacher, ids.student, ids.parent);
  assert.equal(thread.messages.at(-1).body, 'Chào cô, con hôm nay học thế nào?');
  await messageModel.sendMessage(teacher, ids.student, ids.parent, 'Con học tốt ạ.');
  assert.equal(await messageModel.countUnread(parent), 1);
  assert.equal(await messageModel.countUnread(teacher), 0);
  assert.equal(db.parent_teacher_messages.length, 2);
  assert.equal(db.student_teacher_messages.length, 2, 'the two kinds are stored separately');
});

test('nobody can message outside their own classes', async () => {
  const forbidden = { code: 'FORBIDDEN' };
  await assert.rejects(messageModel.sendStudentMessage(otherStudent, ids.otherStudent, ids.teacher, 'Chào cô'), forbidden);
  await assert.rejects(messageModel.sendStudentMessage(otherTeacher, ids.student, ids.otherTeacher, 'Chào em'), forbidden);
  await assert.rejects(messageModel.getStudentThread(student, ids.student, ids.otherTeacher), forbidden);
  await assert.rejects(messageModel.getStudentThread(otherStudent, ids.student, ids.teacher), forbidden);
  await assert.rejects(messageModel.getStudentThread(parent, ids.student, ids.teacher), forbidden);
  await assert.rejects(messageModel.sendMessage(student, ids.student, ids.teacher, 'Chào cô'), forbidden);
  assert.deepEqual(await messageModel.listThreads(otherTeacher).then((threads) => threads.map((thread) => thread.kind)), ['student']);
});
