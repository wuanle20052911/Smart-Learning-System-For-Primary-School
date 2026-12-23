const test = require('node:test');
const assert = require('node:assert/strict');
const {
  buildContacts, summarizeThreads, findContact, normalizeMessageBody, createTtlCache,
  buildStudentContacts, summarizeStudentThreads, findStudentContact, sortThreads
} = require('../services/messaging');
const { parseMessageAttachment } = require('../services/messageAttachment');

const users = [
  { id: 'p1', full_name: 'Chị Lan', role: 'parent' },
  { id: 'p2', full_name: 'Anh Minh', role: 'parent' },
  { id: 's1', full_name: 'Nguyễn An', role: 'student' },
  { id: 's2', full_name: 'Trần Bình', role: 'student' },
  { id: 't1', full_name: 'Hoa', role: 'teacher' },
  { id: 't2', full_name: 'Tuấn', role: 'teacher' },
  { id: 'a1', full_name: 'Quản trị', role: 'admin' }
];
const usersById = new Map(users.map((user) => [user.id, user]));

function contactsFor(overrides = {}) {
  return buildContacts({
    links: [{ parent_id: 'p1', student_id: 's1' }, { parent_id: 'p2', student_id: 's2' }],
    memberships: [
      { student_id: 's1', class_id: 'c1' },
      { student_id: 's1', class_id: 'c2' },
      { student_id: 's2', class_id: 'c2' }
    ],
    classes: [
      { id: 'c1', name: 'Lớp 3A', created_by: 'a1', assigned_teacher_id: 't1' },
      { id: 'c2', name: 'Lớp 3B', created_by: 't2', assigned_teacher_id: null }
    ],
    usersById,
    ...overrides
  });
}

test('contacts pair each linked parent with every teacher of the child', () => {
  const contacts = contactsFor();
  const pairs = contacts.map((contact) => `${contact.parent.id}-${contact.student.id}-${contact.teacher.id}`).sort();
  assert.deepEqual(pairs, ['p1-s1-t1', 'p1-s1-t2', 'p2-s2-t2']);
});

test('class creators who are admins are not treated as teachers', () => {
  const contacts = contactsFor();
  assert.ok(contacts.every((contact) => contact.teacher.id !== 'a1'));
});

test('a teacher who teaches the child in two classes gets one thread listing both classes', () => {
  const contacts = buildContacts({
    links: [{ parent_id: 'p1', student_id: 's1' }],
    memberships: [{ student_id: 's1', class_id: 'c1' }, { student_id: 's1', class_id: 'c3' }],
    classes: [
      { id: 'c1', name: 'Lớp 3A', created_by: 't1', assigned_teacher_id: null },
      { id: 'c3', name: 'CLB Toán', created_by: 't1', assigned_teacher_id: 't1' }
    ],
    usersById
  });
  assert.equal(contacts.length, 1);
  assert.deepEqual(contacts[0].classes, ['Lớp 3A', 'CLB Toán']);
});

test('findContact only allows the exact parent–teacher pair for that child', () => {
  const contacts = contactsFor();
  assert.ok(findContact(contacts, { id: 'p1', role: 'parent' }, 's1', 't1'));
  assert.equal(findContact(contacts, { id: 'p1', role: 'parent' }, 's2', 't2'), null, 'not linked to s2');
  assert.equal(findContact(contacts, { id: 'p2', role: 'parent' }, 's2', 't1'), null, 't1 does not teach s2');
  assert.ok(findContact(contacts, { id: 't2', role: 'teacher' }, 's2', 'p2'));
  assert.equal(findContact(contacts, { id: 't1', role: 'teacher' }, 's2', 'p2'), null);
  assert.equal(findContact(contacts, { id: 't1', role: 'teacher' }, 's1', 'p2'), null, 'p2 is not the parent of s1');
});

test('summarizeThreads counts unread incoming messages and sorts by latest activity', () => {
  const contacts = contactsFor().filter((contact) => contact.parent.id === 'p1');
  const messages = [
    { student_id: 's1', parent_id: 'p1', teacher_id: 't1', sender_id: 't1', body: 'Chào chị', created_at: '2026-11-20T08:00:00Z', read_at: null },
    { student_id: 's1', parent_id: 'p1', teacher_id: 't1', sender_id: 't1', body: 'Con học tốt', created_at: '2026-11-20T09:00:00Z', read_at: null },
    { student_id: 's1', parent_id: 'p1', teacher_id: 't1', sender_id: 'p1', body: 'Cảm ơn cô', created_at: '2026-11-20T07:00:00Z', read_at: null },
    { student_id: 's1', parent_id: 'p1', teacher_id: 't2', sender_id: 't2', body: 'Đã đọc', created_at: '2026-11-19T07:00:00Z', read_at: '2026-11-19T08:00:00Z' }
  ];
  const threads = summarizeThreads(contacts, messages, 'p1');
  assert.equal(threads[0].teacher.id, 't1');
  assert.equal(threads[0].unread, 2);
  assert.equal(threads[0].last_message.body, 'Con học tốt');
  assert.equal(threads[0].last_message.from_me, false);
  assert.equal(threads[1].unread, 0);
});

test('thread summaries identify audio attachments', () => {
  const contacts = contactsFor().filter((contact) => contact.parent.id === 'p1');
  const threads = summarizeThreads(contacts, [{
    student_id: 's1',
    parent_id: 'p1',
    teacher_id: 't1',
    sender_id: 't1',
    body: '',
    attachment_name: 'voice.webm',
    attachment_type: 'audio/webm',
    created_at: '2026-11-20T08:00:00Z',
    read_at: null
  }], 'p1');
  assert.equal(threads[0].last_message.body, '🎙 voice.webm');
});

test('message bodies are trimmed and limited to 2000 characters', () => {
  assert.equal(normalizeMessageBody('  Xin chào cô\r\n  '), 'Xin chào cô');
  assert.throws(() => normalizeMessageBody('   '), /không được để trống/);
  assert.throws(() => normalizeMessageBody(42), /không được để trống/);
  assert.throws(() => normalizeMessageBody('a'.repeat(2001)), /2000/);
  assert.equal(normalizeMessageBody('a'.repeat(2000)).length, 2000);
});

test('contact cache reuses a loaded value until it expires, and shares concurrent loads', async () => {
  let clock = 0;
  let loads = 0;
  const cache = createTtlCache({ ttlMs: 1000, now: () => clock });
  const load = async () => { loads += 1; return `v${loads}`; };
  const [first, second] = await Promise.all([cache.get('t1', load), cache.get('t1', load)]);
  assert.equal(first, 'v1');
  assert.equal(second, 'v1');
  assert.equal(await cache.get('t1', load), 'v1');
  clock = 1001;
  assert.equal(await cache.get('t1', load), 'v2');
  assert.equal(loads, 2);
});

test('contact cache can be bypassed with fresh and cleared', async () => {
  let loads = 0;
  const cache = createTtlCache({ ttlMs: 60000 });
  const load = async () => { loads += 1; return loads; };
  assert.equal(await cache.get('k', load), 1);
  assert.equal(await cache.get('k', load, { fresh: true }), 2);
  assert.equal(await cache.get('k', load), 2);
  cache.clear();
  assert.equal(await cache.get('k', load), 3);
});

test('a failed load is not cached', async () => {
  const cache = createTtlCache({ ttlMs: 60000 });
  await assert.rejects(cache.get('k', async () => { throw new Error('down'); }));
  assert.equal(await cache.get('k', async () => 'ok'), 'ok');
});

function studentContacts() {
  return buildStudentContacts({
    memberships: [
      { student_id: 's1', class_id: 'c1' },
      { student_id: 's1', class_id: 'c2' },
      { student_id: 's2', class_id: 'c2' },
      { student_id: 'p1', class_id: 'c1' }
    ],
    classes: [
      { id: 'c1', name: 'Lớp 3A', created_by: 'a1', assigned_teacher_id: 't1' },
      { id: 'c2', name: 'Lớp 3B', created_by: 't2', assigned_teacher_id: null }
    ],
    usersById
  });
}

test('student conversations pair each student with every teacher of their classes', () => {
  const contacts = studentContacts();
  assert.deepEqual(contacts.map((contact) => contact.key).sort(), ['student:s1:t1', 'student:s1:t2', 'student:s2:t2']);
  assert.ok(contacts.every((contact) => contact.kind === 'student' && !contact.parent));
  assert.ok(contacts.every((contact) => contact.teacher.id !== 'a1'), 'admins who created a class are not teachers');
});

test('a teacher of two of a student\'s classes gets one student conversation listing both', () => {
  const contacts = buildStudentContacts({
    memberships: [{ student_id: 's1', class_id: 'c1' }, { student_id: 's1', class_id: 'c3' }],
    classes: [
      { id: 'c1', name: 'Lớp 3A', created_by: 't1', assigned_teacher_id: null },
      { id: 'c3', name: 'CLB Toán', created_by: 't1', assigned_teacher_id: 't1' }
    ],
    usersById
  });
  assert.equal(contacts.length, 1);
  assert.deepEqual(contacts[0].classes, ['Lớp 3A', 'CLB Toán']);
});

test('findStudentContact only lets the student and their class teacher into the conversation', () => {
  const contacts = studentContacts();
  assert.ok(findStudentContact(contacts, { id: 's1', role: 'student' }, 's1', 't1'));
  assert.ok(findStudentContact(contacts, { id: 't1', role: 'teacher' }, 's1', 't1'));
  assert.equal(findStudentContact(contacts, { id: 's2', role: 'student' }, 's1', 't1'), null, 'another student');
  assert.equal(findStudentContact(contacts, { id: 's2', role: 'student' }, 's2', 't1'), null, 't1 does not teach s2');
  assert.equal(findStudentContact(contacts, { id: 't1', role: 'teacher' }, 's2', 't1'), null);
  assert.equal(findStudentContact(contacts, { id: 't2', role: 'teacher' }, 's1', 't1'), null, 'another teacher');
  assert.equal(findStudentContact(contacts, { id: 'p1', role: 'parent' }, 's1', 't1'), null, 'parents cannot join');
});

test('parent conversations carry kind parent so the teacher inbox can tell them apart', () => {
  assert.ok(contactsFor().every((contact) => contact.kind === 'parent'));
});

test('student thread summaries count only incoming unread messages', () => {
  const contacts = studentContacts().filter((contact) => contact.student.id === 's1');
  const threads = summarizeStudentThreads(contacts, [
    { student_id: 's1', teacher_id: 't2', sender_id: 't2', body: 'Em làm bài tốt lắm', created_at: '2026-11-20T09:00:00Z', read_at: null },
    { student_id: 's1', teacher_id: 't2', sender_id: 't2', body: 'Nhớ ôn bài nhé', created_at: '2026-11-20T08:00:00Z', read_at: null },
    { student_id: 's1', teacher_id: 't2', sender_id: 's1', body: 'Em chào cô', created_at: '2026-11-20T07:00:00Z', read_at: null },
    { student_id: 's1', teacher_id: 't1', sender_id: 't1', body: '', attachment_name: 'voice.webm', attachment_type: 'audio/webm', created_at: '2026-11-19T07:00:00Z', read_at: '2026-11-19T08:00:00Z' }
  ], 's1');
  assert.equal(threads[0].teacher.id, 't2');
  assert.equal(threads[0].unread, 2);
  assert.equal(threads[0].last_message.body, 'Em làm bài tốt lắm');
  assert.equal(threads[1].unread, 0);
  assert.equal(threads[1].last_message.body, '🎙 voice.webm');
});

test('a teacher inbox merges parent and student conversations by latest activity', () => {
  const parentThreads = summarizeThreads(contactsFor().filter((contact) => contact.teacher.id === 't2'), [
    { student_id: 's2', parent_id: 'p2', teacher_id: 't2', sender_id: 'p2', body: 'Chào cô', created_at: '2026-11-20T08:00:00Z', read_at: null }
  ], 't2');
  const studentThreads = summarizeStudentThreads(studentContacts().filter((contact) => contact.teacher.id === 't2'), [
    { student_id: 's1', teacher_id: 't2', sender_id: 's1', body: 'Em hỏi bài ạ', created_at: '2026-11-20T09:00:00Z', read_at: null }
  ], 't2');
  const inbox = sortThreads([...parentThreads, ...studentThreads]);
  assert.equal(inbox.length, 4);
  assert.equal(inbox[0].kind, 'student');
  assert.equal(inbox[0].student.id, 's1');
  assert.equal(inbox[1].kind, 'parent');
  assert.equal(inbox.reduce((total, thread) => total + thread.unread, 0), 2);
});

test('message attachments validate allowed type, extension, size, and file signature', () => {
  const png = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10, 0]);
  const attachment = parseMessageAttachment({
    name: 'bai-tap.png',
    type: 'image/png',
    size: png.length,
    base64: png.toString('base64')
  });
  assert.equal(attachment.name, 'bai-tap.png');
  assert.equal(attachment.type, 'image/png');
  assert.equal(attachment.buffer.length, png.length);
  assert.throws(() => parseMessageAttachment({
    name: 'bai-tap.pdf',
    type: 'application/pdf',
    size: png.length,
    base64: png.toString('base64')
  }), /Định dạng tệp/);
  assert.throws(() => parseMessageAttachment({
    name: 'bai-tap.png',
    type: 'image/png',
    size: 5 * 1024 * 1024 + 1,
    base64: ''
  }), /5 MB/);
});

test('recorded audio accepts supported container signatures and rejects renamed files', () => {
  const webm = Buffer.from([0x1a, 0x45, 0xdf, 0xa3, 0x01]);
  const attachment = parseMessageAttachment({
    name: 'voice.webm',
    type: 'audio/webm',
    size: webm.length,
    base64: webm.toString('base64')
  });
  assert.equal(attachment.type, 'audio/webm');
  assert.equal(attachment.name, 'voice.webm');
  assert.throws(() => parseMessageAttachment({
    name: 'voice.webm',
    type: 'audio/webm',
    size: 4,
    base64: Buffer.from('fake').toString('base64')
  }), /Định dạng tệp/);
});
