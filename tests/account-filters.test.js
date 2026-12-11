const test = require('node:test');
const assert = require('node:assert/strict');
const { attachClasses } = require('../models/userModel');

const load = () => import('../src/services/accountFilters.js');

const classA = { id: 'c-3a', name: 'Lớp 3A', grade: '3' };
const classB = { id: 'c-3b', name: 'Lớp 3B', grade: '3' };

test('gắn lớp: học sinh theo lớp học, giáo viên theo lớp phụ trách, phụ huynh theo lớp của con', () => {
  const profiles = [
    { id: 's1', role: 'student' },
    { id: 's2', role: 'student' },
    { id: 't1', role: 'teacher' },
    { id: 'p1', role: 'parent' },
    { id: 'p2', role: 'parent' }
  ];
  const classes = [{ ...classB, assigned_teacher_id: 't1' }, { ...classA, assigned_teacher_id: 't1' }];
  const members = [{ class_id: 'c-3a', student_id: 's1' }, { class_id: 'c-3b', student_id: 's2' }, { class_id: 'gone', student_id: 's2' }];
  const links = [{ parent_id: 'p1', student_id: 's1' }, { parent_id: 'p1', student_id: 's2' }];

  const byId = Object.fromEntries(attachClasses(profiles, classes, members, links).map((user) => [user.id, user.classes]));
  assert.deepEqual(byId.s1, [classA]);
  assert.deepEqual(byId.s2, [classB]);
  assert.deepEqual(byId.t1, [classA, classB]);
  assert.deepEqual(byId.p1, [classA, classB]);
  assert.deepEqual(byId.p2, []);
});

const users = [
  { id: 's1', role: 'student', full_name: 'Nguyễn Văn An', email: 'an@example.com', disabled: false, classes: [classA] },
  { id: 's2', role: 'student', full_name: 'Trần Thị Bình', email: 'binh@example.com', disabled: true, classes: [classB] },
  { id: 's3', role: 'student', full_name: 'Lê Đức', email: 'duc@example.com', disabled: false, classes: [] },
  { id: 't1', role: 'teacher', full_name: 'Cô Hoa', email: 'hoa@example.com', disabled: false, classes: [classA, classB] },
  { id: 'p1', role: 'parent', full_name: 'Phụ huynh An', email: 'ph@example.com', disabled: false, classes: [classA] }
];
const ids = (list) => list.map((user) => user.id);

test('lọc tài khoản theo vai trò, lớp, trạng thái và từ khóa không dấu', async () => {
  const { filterAccounts, NO_CLASS } = await load();
  assert.deepEqual(ids(filterAccounts(users, {})), ['s1', 's2', 's3', 't1', 'p1']);
  assert.deepEqual(ids(filterAccounts(users, { classId: 'c-3a' })), ['s1', 't1', 'p1']);
  assert.deepEqual(ids(filterAccounts(users, { role: 'student', classId: 'c-3a' })), ['s1']);
  assert.deepEqual(ids(filterAccounts(users, { classId: NO_CLASS })), ['s3']);
  assert.deepEqual(ids(filterAccounts(users, { status: 'disabled' })), ['s2']);
  assert.deepEqual(ids(filterAccounts(users, { query: 'nguyen van' })), ['s1']);
  assert.deepEqual(ids(filterAccounts(users, { query: 'duc' })), ['s3']);
  assert.deepEqual(ids(filterAccounts(users, { query: 'HOA@' })), ['t1']);
});

test('danh sách lớp để lọc đếm đúng theo vai trò đang chọn', async () => {
  const { buildClassOptions } = await load();
  const all = buildClassOptions(users);
  assert.deepEqual(all.options.map((item) => [item.name, item.count]), [['Lớp 3A', 3], ['Lớp 3B', 2]]);
  assert.equal(all.withoutClass, 1);
  assert.equal(all.total, 5);
  const students = buildClassOptions(users, 'student');
  assert.deepEqual(students.options.map((item) => [item.name, item.count]), [['Lớp 3A', 1], ['Lớp 3B', 1]]);
  assert.equal(students.withoutClass, 1);
});
