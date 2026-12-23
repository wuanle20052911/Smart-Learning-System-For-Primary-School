const MAX_MESSAGE_LENGTH = 2000;

function normalizeMessageBody(value) {
  const body = typeof value === 'string' ? value.replace(/\r\n/g, '\n').trim() : '';
  if (!body) {
    const error = new Error('Tin nhắn không được để trống.');
    error.code = 'INVALID_MESSAGE';
    throw error;
  }
  if (body.length > MAX_MESSAGE_LENGTH) {
    const error = new Error(`Tin nhắn tối đa ${MAX_MESSAGE_LENGTH} ký tự.`);
    error.code = 'INVALID_MESSAGE';
    throw error;
  }
  return body;
}

// Giáo viên của một lớp: người được phân công, hoặc người tạo lớp nếu đó là giáo viên.
function classTeacherIds(classRow, teacherIds) {
  return [classRow.assigned_teacher_id, classRow.created_by]
    .filter((id, index, list) => id && teacherIds.has(id) && list.indexOf(id) === index);
}

const threadKey = (studentId, parentId, teacherId) => `${studentId}:${parentId}:${teacherId}`;

/**
 * Danh sách người được nhắn tin, mỗi mục là một bộ (học sinh, phụ huynh, giáo viên).
 * links: parent_student_links; memberships: class_members; classes: classes;
 * users: map id -> { id, full_name, role }.
 */
function buildContacts({ links, memberships, classes, usersById }) {
  const teacherIds = new Set([...usersById.values()].filter((user) => user.role === 'teacher').map((user) => user.id));
  const classesById = new Map(classes.map((row) => [row.id, row]));
  const contacts = new Map();
  links.forEach((link) => {
    const student = usersById.get(link.student_id);
    const parent = usersById.get(link.parent_id);
    if (!student || student.role !== 'student' || !parent || parent.role !== 'parent') return;
    memberships
      .filter((membership) => membership.student_id === link.student_id)
      .forEach((membership) => {
        const classRow = classesById.get(membership.class_id);
        if (!classRow) return;
        classTeacherIds(classRow, teacherIds).forEach((teacherId) => {
          const key = threadKey(student.id, parent.id, teacherId);
          const teacher = usersById.get(teacherId);
          const existing = contacts.get(key);
          if (existing) {
            if (!existing.classes.includes(classRow.name)) existing.classes.push(classRow.name);
            return;
          }
          contacts.set(key, {
            key,
            kind: 'parent',
            student: { id: student.id, full_name: student.full_name || 'Học sinh' },
            parent: { id: parent.id, full_name: parent.full_name || 'Phụ huynh' },
            teacher: { id: teacher.id, full_name: teacher.full_name || 'Giáo viên' },
            classes: [classRow.name]
          });
        });
      });
  });
  return [...contacts.values()];
}

const studentThreadKey = (studentId, teacherId) => `student:${studentId}:${teacherId}`;

/**
 * Danh sách cuộc trò chuyện học sinh–giáo viên, mỗi mục là một cặp (học sinh, giáo viên dạy lớp của em).
 * memberships: class_members; classes: classes; usersById: map id -> { id, full_name, role }.
 */
function buildStudentContacts({ memberships, classes, usersById }) {
  const teacherIds = new Set([...usersById.values()].filter((user) => user.role === 'teacher').map((user) => user.id));
  const classesById = new Map(classes.map((row) => [row.id, row]));
  const contacts = new Map();
  memberships.forEach((membership) => {
    const student = usersById.get(membership.student_id);
    const classRow = classesById.get(membership.class_id);
    if (!student || student.role !== 'student' || !classRow) return;
    classTeacherIds(classRow, teacherIds).forEach((teacherId) => {
      const key = studentThreadKey(student.id, teacherId);
      const existing = contacts.get(key);
      if (existing) {
        if (!existing.classes.includes(classRow.name)) existing.classes.push(classRow.name);
        return;
      }
      const teacher = usersById.get(teacherId);
      contacts.set(key, {
        key,
        kind: 'student',
        student: { id: student.id, full_name: student.full_name || 'Học sinh' },
        teacher: { id: teacher.id, full_name: teacher.full_name || 'Giáo viên' },
        classes: [classRow.name]
      });
    });
  });
  return [...contacts.values()];
}

function lastMessagePreview(message, viewerId) {
  return {
    body: message.attachment_name
      ? `${message.attachment_type?.startsWith('audio/') ? '🎙' : '📎'} ${message.attachment_name}`
      : message.body.slice(0, 140),
    created_at: message.created_at,
    from_me: message.sender_id === viewerId
  };
}

function summarize(contacts, messages, viewerId, keyOfMessage) {
  const stats = new Map();
  messages.forEach((message) => {
    const key = keyOfMessage(message);
    const entry = stats.get(key) || { last: null, unread: 0 };
    if (!entry.last || new Date(message.created_at) > new Date(entry.last.created_at)) entry.last = message;
    if (message.sender_id !== viewerId && !message.read_at) entry.unread += 1;
    stats.set(key, entry);
  });
  return contacts.map((contact) => {
    const entry = stats.get(contact.key);
    return {
      ...contact,
      unread: entry?.unread || 0,
      last_message: entry?.last ? lastMessagePreview(entry.last, viewerId) : null
    };
  });
}

/** Xếp cuộc trò chuyện mới hoạt động lên đầu, rồi theo tên học sinh, phụ huynh/giáo viên. */
function sortThreads(threads) {
  return threads.sort((left, right) => {
    const leftTime = left.last_message ? new Date(left.last_message.created_at).getTime() : 0;
    const rightTime = right.last_message ? new Date(right.last_message.created_at).getTime() : 0;
    return rightTime - leftTime
      || left.student.full_name.localeCompare(right.student.full_name, 'vi')
      || (left.parent ? 0 : 1) - (right.parent ? 0 : 1)
      || left.teacher.full_name.localeCompare(right.teacher.full_name, 'vi');
  });
}

/** Gắn tin nhắn cuối và số tin chưa đọc vào từng cuộc trò chuyện phụ huynh–giáo viên của người dùng. */
function summarizeThreads(contacts, messages, viewerId) {
  return sortThreads(summarize(contacts, messages, viewerId,
    (message) => threadKey(message.student_id, message.parent_id, message.teacher_id)));
}

/** Như summarizeThreads nhưng cho cuộc trò chuyện học sinh–giáo viên. */
function summarizeStudentThreads(contacts, messages, viewerId) {
  return sortThreads(summarize(contacts, messages, viewerId,
    (message) => studentThreadKey(message.student_id, message.teacher_id)));
}

/** Cuộc trò chuyện học sinh–giáo viên mà người xem (đúng học sinh hoặc đúng giáo viên) được tham gia. */
function findStudentContact(contacts, viewer, studentId, teacherId) {
  return contacts.find((contact) => contact.student.id === studentId && contact.teacher.id === teacherId && (
    viewer.role === 'student' ? contact.student.id === viewer.id
      : viewer.role === 'teacher' ? contact.teacher.id === viewer.id
        : false
  )) || null;
}

/** Tìm cuộc trò chuyện mà người xem được phép tham gia; null nếu không có quan hệ hợp lệ. */
function findContact(contacts, viewer, studentId, otherId) {
  return contacts.find((contact) => contact.student.id === studentId && (
    viewer.role === 'parent'
      ? contact.parent.id === viewer.id && contact.teacher.id === otherId
      : contact.teacher.id === viewer.id && contact.parent.id === otherId
  )) || null;
}

// Nhớ kết quả theo khóa trong một khoảng ngắn; các lượt gọi trùng khóa cùng lúc dùng chung một lần tải.
function createTtlCache({ ttlMs, maxEntries = 1000, now = () => Date.now() }) {
  const entries = new Map();
  const pending = new Map();
  return {
    async get(key, load, { fresh = false } = {}) {
      const entry = entries.get(key);
      if (!fresh && entry && entry.expiresAt > now()) return entry.value;
      if (!fresh && pending.has(key)) return pending.get(key);
      const promise = Promise.resolve().then(load).then((value) => {
        entries.delete(key);
        if (entries.size >= maxEntries) entries.delete(entries.keys().next().value);
        entries.set(key, { value, expiresAt: now() + ttlMs });
        return value;
      }).finally(() => { if (pending.get(key) === promise) pending.delete(key); });
      pending.set(key, promise);
      return promise;
    },
    clear(key) {
      if (key === undefined) entries.clear();
      else entries.delete(key);
    }
  };
}

module.exports = {
  MAX_MESSAGE_LENGTH, normalizeMessageBody, buildContacts, summarizeThreads, findContact, threadKey,
  studentThreadKey, buildStudentContacts, summarizeStudentThreads, findStudentContact, sortThreads, createTtlCache
};
