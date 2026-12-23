const crypto = require('crypto');
const { getSupabaseAdminClient } = require('./supabaseAdminClient');
const {
  buildContacts, summarizeThreads, findContact, normalizeMessageBody, createTtlCache,
  buildStudentContacts, summarizeStudentThreads, findStudentContact, sortThreads
} = require('../services/messaging');
const { parseMessageAttachment } = require('../services/messageAttachment');
const { notifyMessage } = require('../services/emailNotification');

const MESSAGE_FIELDS = 'id,student_id,parent_id,teacher_id,sender_id,body,created_at,read_at,attachment_path,attachment_name,attachment_type,attachment_size';
const STUDENT_MESSAGE_FIELDS = 'id,student_id,teacher_id,sender_id,body,created_at,read_at,attachment_path,attachment_name,attachment_type,attachment_size';
const PARENT_TEACHER_ATTACHMENT_BUCKET = 'parent-teacher-chat-attachments';
const STUDENT_TEACHER_ATTACHMENT_BUCKET = 'student-teacher-chat-attachments';
const PARENT_TABLE = 'parent_teacher_messages';
const STUDENT_TABLE = 'student_teacher_messages';
const THREAD_PAGE = 200;

// Danh bạ (ai được nhắn với ai) cần ~6 lượt hỏi Supabase nối tiếp nhau nhưng hiếm khi đổi,
// nên nhớ 60 giây cho mỗi tài khoản. Khi không tìm thấy cuộc trò chuyện thì tải lại ngay một lần
// để liên kết phụ huynh hay lớp mới vẫn dùng được liền.
const CONTACTS_TTL_MS = 60 * 1000;
const contactsCache = createTtlCache({ ttlMs: CONTACTS_TTL_MS });

async function fetchAll(buildQuery) {
  const rows = [];
  const pageSize = 1000;
  for (let offset = 0; ; offset += pageSize) {
    const { data, error } = await buildQuery().range(offset, offset + pageSize - 1);
    if (error) throw error;
    rows.push(...(data || []));
    if (!data || data.length < pageSize) return rows;
  }
}

async function fetchIn(ids, buildQuery, chunkSize = 200) {
  const rows = [];
  for (let index = 0; index < ids.length; index += chunkSize) {
    rows.push(...await fetchAll(() => buildQuery(ids.slice(index, index + chunkSize))));
  }
  return rows;
}

const unique = (values) => [...new Set(values.filter(Boolean))];

function forbidden(message = 'Bạn không có quyền nhắn tin trong cuộc trò chuyện này.') {
  const error = new Error(message);
  error.code = 'FORBIDDEN';
  return error;
}

// Cuộc trò chuyện phụ huynh–giáo viên: mỗi bộ (học sinh, phụ huynh, giáo viên).
async function loadContacts(client, viewer) {
  let links;
  if (viewer.role === 'parent') {
    links = await fetchAll(() => client.from('parent_student_links')
      .select('parent_id,student_id').eq('parent_id', viewer.id).order('student_id'));
  } else if (viewer.role === 'teacher') {
    const teacherClasses = await fetchAll(() => client.from('classes')
      .select('id').or(`created_by.eq.${viewer.id},assigned_teacher_id.eq.${viewer.id}`).order('id'));
    const classIds = teacherClasses.map((row) => row.id);
    if (!classIds.length) return [];
    const members = await fetchIn(classIds, (ids) => client.from('class_members')
      .select('student_id').in('class_id', ids).order('student_id'));
    const studentIds = unique(members.map((row) => row.student_id));
    if (!studentIds.length) return [];
    links = await fetchIn(studentIds, (ids) => client.from('parent_student_links')
      .select('parent_id,student_id').in('student_id', ids).order('student_id'));
  } else {
    throw forbidden('Tin nhắn chỉ dành cho phụ huynh và giáo viên.');
  }
  if (!links.length) return [];

  const studentIds = unique(links.map((link) => link.student_id));
  const memberships = await fetchIn(studentIds, (ids) => client.from('class_members')
    .select('student_id,class_id').in('student_id', ids).order('class_id'));
  const classIds = unique(memberships.map((row) => row.class_id));
  const classes = classIds.length
    ? await fetchIn(classIds, (ids) => client.from('classes')
      .select('id,name,created_by,assigned_teacher_id').in('id', ids).order('id'))
    : [];
  const userIds = unique([
    ...links.flatMap((link) => [link.parent_id, link.student_id]),
    ...classes.flatMap((row) => [row.created_by, row.assigned_teacher_id])
  ]);
  const users = await fetchIn(userIds, (ids) => client.from('users')
    .select('id,full_name,role').in('id', ids).order('id'));
  const usersById = new Map(users.map((user) => [user.id, user]));

  return buildContacts({ links, memberships, classes, usersById })
    .filter((contact) => (viewer.role === 'parent' ? contact.parent.id : contact.teacher.id) === viewer.id);
}

// Cuộc trò chuyện học sinh–giáo viên: học sinh thấy giáo viên các lớp mình học,
// giáo viên thấy học sinh trong các lớp mình dạy.
async function loadStudentContacts(client, viewer) {
  let memberships;
  if (viewer.role === 'student') {
    memberships = await fetchAll(() => client.from('class_members')
      .select('student_id,class_id').eq('student_id', viewer.id).order('class_id'));
  } else if (viewer.role === 'teacher') {
    const teacherClasses = await fetchAll(() => client.from('classes')
      .select('id').or(`created_by.eq.${viewer.id},assigned_teacher_id.eq.${viewer.id}`).order('id'));
    const classIds = teacherClasses.map((row) => row.id);
    if (!classIds.length) return [];
    memberships = await fetchIn(classIds, (ids) => client.from('class_members')
      .select('student_id,class_id').in('class_id', ids).order('student_id'));
  } else {
    throw forbidden('Tin nhắn học sinh–giáo viên chỉ dành cho học sinh và giáo viên.');
  }
  if (!memberships.length) return [];
  const classIds = unique(memberships.map((row) => row.class_id));
  const classes = await fetchIn(classIds, (ids) => client.from('classes')
    .select('id,name,created_by,assigned_teacher_id').in('id', ids).order('id'));
  const userIds = unique([
    ...memberships.map((row) => row.student_id),
    ...classes.flatMap((row) => [row.created_by, row.assigned_teacher_id])
  ]);
  const users = await fetchIn(userIds, (ids) => client.from('users')
    .select('id,full_name,role').in('id', ids).order('id'));
  const usersById = new Map(users.map((user) => [user.id, user]));
  return buildStudentContacts({ memberships, classes, usersById })
    .filter((contact) => (viewer.role === 'student' ? contact.student.id : contact.teacher.id) === viewer.id);
}

function cachedContacts(client, viewer, options) {
  return contactsCache.get(`parent-chat:${viewer.role}:${viewer.id}`, () => loadContacts(client, viewer), options);
}

function cachedStudentContacts(client, viewer, options) {
  return contactsCache.get(`student-chat:${viewer.role}:${viewer.id}`, () => loadStudentContacts(client, viewer), options);
}

async function resolveContact(client, viewer, studentId, otherId) {
  const contact = findContact(await cachedContacts(client, viewer), viewer, studentId, otherId)
    || findContact(await cachedContacts(client, viewer, { fresh: true }), viewer, studentId, otherId);
  if (!contact) throw forbidden();
  return contact;
}

async function resolveStudentContact(client, viewer, studentId, teacherId) {
  const contact = findStudentContact(await cachedStudentContacts(client, viewer), viewer, studentId, teacherId)
    || findStudentContact(await cachedStudentContacts(client, viewer, { fresh: true }), viewer, studentId, teacherId);
  if (!contact) throw forbidden();
  return contact;
}

function clearContactsCache() {
  contactsCache.clear();
}

async function listParentThreads(client, viewer) {
  const column = viewer.role === 'parent' ? 'parent_id' : 'teacher_id';
  // Danh bạ và tin nhắn không phụ thuộc nhau nên tải song song.
  const [contacts, { data: messages, error }] = await Promise.all([
    cachedContacts(client, viewer),
    client.from(PARENT_TABLE)
      .select(MESSAGE_FIELDS)
      .eq(column, viewer.id)
      .order('created_at', { ascending: false })
      .limit(3000)
  ]);
  if (error) throw error;
  if (!contacts.length) return [];
  return summarizeThreads(contacts, messages || [], viewer.id);
}

async function listStudentThreads(client, viewer) {
  const column = viewer.role === 'student' ? 'student_id' : 'teacher_id';
  const [contacts, { data: messages, error }] = await Promise.all([
    cachedStudentContacts(client, viewer),
    client.from(STUDENT_TABLE)
      .select(STUDENT_MESSAGE_FIELDS)
      .eq(column, viewer.id)
      .order('created_at', { ascending: false })
      .limit(3000)
  ]);
  if (error) throw error;
  if (!contacts.length) return [];
  return summarizeStudentThreads(contacts, messages || [], viewer.id);
}

/**
 * Mọi cuộc trò chuyện của người xem. Mỗi mục có `kind`: 'parent' (phụ huynh–giáo viên)
 * hoặc 'student' (học sinh–giáo viên). Giáo viên nhận cả hai loại.
 */
async function listThreads(viewer) {
  const client = getSupabaseAdminClient();
  if (viewer.role === 'parent') return listParentThreads(client, viewer);
  if (viewer.role === 'student') return listStudentThreads(client, viewer);
  if (viewer.role !== 'teacher') throw forbidden('Tin nhắn chỉ dành cho học sinh, phụ huynh và giáo viên.');
  const [parentThreads, studentThreads] = await Promise.all([
    listParentThreads(client, viewer),
    listStudentThreads(client, viewer)
  ]);
  return sortThreads([...parentThreads, ...studentThreads]);
}

async function countTable(table, column, viewerId) {
  const { count, error } = await getSupabaseAdminClient().from(table)
    .select('id', { count: 'exact', head: true })
    .eq(column, viewerId)
    .neq('sender_id', viewerId)
    .is('read_at', null);
  if (error) throw error;
  return count || 0;
}

async function countUnread(viewer) {
  if (viewer.role === 'parent') return countTable(PARENT_TABLE, 'parent_id', viewer.id);
  if (viewer.role === 'student') return countTable(STUDENT_TABLE, 'student_id', viewer.id);
  if (viewer.role !== 'teacher') return 0;
  const [parentUnread, studentUnread] = await Promise.all([
    countTable(PARENT_TABLE, 'teacher_id', viewer.id),
    countTable(STUDENT_TABLE, 'teacher_id', viewer.id)
  ]);
  return parentUnread + studentUnread;
}

// Mô tả cách đọc/ghi từng loại cuộc trò chuyện.
const PARENT_CHANNEL = {
  table: PARENT_TABLE,
  fields: MESSAGE_FIELDS,
  bucket: PARENT_TEACHER_ATTACHMENT_BUCKET,
  resolve: resolveContact,
  query: (client, contact) => client.from(PARENT_TABLE)
    .select(MESSAGE_FIELDS)
    .eq('student_id', contact.student.id)
    .eq('parent_id', contact.parent.id)
    .eq('teacher_id', contact.teacher.id),
  row: (contact) => ({ student_id: contact.student.id, parent_id: contact.parent.id, teacher_id: contact.teacher.id }),
  path: (contact, messageId) => `${contact.student.id}/${contact.parent.id}/${contact.teacher.id}/${messageId}`
};

const STUDENT_CHANNEL = {
  table: STUDENT_TABLE,
  fields: STUDENT_MESSAGE_FIELDS,
  bucket: STUDENT_TEACHER_ATTACHMENT_BUCKET,
  resolve: resolveStudentContact,
  query: (client, contact) => client.from(STUDENT_TABLE)
    .select(STUDENT_MESSAGE_FIELDS)
    .eq('student_id', contact.student.id)
    .eq('teacher_id', contact.teacher.id),
  row: (contact) => ({ student_id: contact.student.id, teacher_id: contact.teacher.id }),
  path: (contact, messageId) => `${contact.student.id}/${contact.teacher.id}/${messageId}`
};

async function signedAttachmentUrls(client, messages, bucket) {
  const attachmentMessages = messages.filter((message) => message.attachment_path);
  const signedUrls = new Map();
  for (let index = 0; index < attachmentMessages.length; index += 50) {
    const batch = attachmentMessages.slice(index, index + 50);
    const { data, error } = await client.storage.from(bucket)
      .createSignedUrls(batch.map((message) => message.attachment_path), 3600);
    if (error) throw error;
    (data || []).forEach((file) => {
      if (file.error || !file.path || !file.signedUrl) {
        throw new Error(`Could not create a signed link for message attachment: ${file.error || file.path || 'unknown file'}`);
      }
      signedUrls.set(file.path, file.signedUrl);
    });
  }
  return signedUrls;
}

const publicMessage = (message, viewerId, signedUrls = new Map()) => ({
  id: message.id,
  body: message.body,
  created_at: message.created_at,
  read_at: message.read_at,
  from_me: message.sender_id === viewerId,
  ...(message.attachment_path ? {
    attachment: {
      name: message.attachment_name,
      type: message.attachment_type,
      size: message.attachment_size,
      url: signedUrls.get(message.attachment_path)
    }
  } : {})
});

async function markRead(client, viewer, messages, table = PARENT_TABLE) {
  const unreadIds = messages.filter((message) => message.sender_id !== viewer.id && !message.read_at).map((message) => message.id);
  if (!unreadIds.length) return;
  const readAt = new Date().toISOString();
  const { error } = await client.from(table)
    .update({ read_at: readAt }).in('id', unreadIds);
  if (error) throw error;
  messages.forEach((message) => { if (unreadIds.includes(message.id)) message.read_at = readAt; });
}

// Chỉ lấy tin từ mốc `after` trở đi (kèm trạng thái "đã xem" của tin cuối mình gửi) để hỏi tin mới thật nhẹ.
async function threadUpdates(channel, viewer, studentId, otherId, after) {
  const client = getSupabaseAdminClient();
  const contact = await channel.resolve(client, viewer, studentId, otherId);
  const [{ data, error }, { data: mine, error: mineError }] = await Promise.all([
    channel.query(client, contact)
      .gte('created_at', after)
      .order('created_at', { ascending: true })
      .limit(THREAD_PAGE),
    channel.query(client, contact)
      .eq('sender_id', viewer.id)
      .order('created_at', { ascending: false })
      .limit(1)
  ]);
  if (error) throw error;
  if (mineError) throw mineError;
  const messages = data || [];
  await markRead(client, viewer, messages, channel.table);
  const signedUrls = await signedAttachmentUrls(client, messages, channel.bucket);
  const latestMine = mine?.[0];
  return {
    messages: messages.map((message) => publicMessage(message, viewer.id, signedUrls)),
    latest_mine: latestMine ? { id: latestMine.id, read_at: latestMine.read_at } : null
  };
}

async function fullThread(channel, viewer, studentId, otherId) {
  const client = getSupabaseAdminClient();
  const contact = await channel.resolve(client, viewer, studentId, otherId);
  const { data, error } = await channel.query(client, contact)
    .order('created_at', { ascending: false })
    .limit(THREAD_PAGE);
  if (error) throw error;
  const messages = (data || []).reverse();
  await markRead(client, viewer, messages, channel.table);
  const signedUrls = await signedAttachmentUrls(client, messages, channel.bucket);
  return {
    contact,
    messages: messages.map((message) => publicMessage(message, viewer.id, signedUrls)),
    truncated: messages.length === THREAD_PAGE
  };
}

async function send(channel, viewer, studentId, otherId, rawBody, rawAttachment) {
  const text = typeof rawBody === 'string' ? rawBody.replace(/\r\n/g, '\n').trim() : '';
  const body = text ? normalizeMessageBody(text) : '';
  const attachment = rawAttachment ? parseMessageAttachment(rawAttachment) : null;
  if (!body && !attachment) normalizeMessageBody(body);
  const client = getSupabaseAdminClient();
  const contact = await channel.resolve(client, viewer, studentId, otherId);
  const messageId = crypto.randomUUID();
  const attachmentPath = attachment ? channel.path(contact, messageId) : null;
  if (attachment) {
    const { error: uploadError } = await client.storage.from(channel.bucket).upload(attachmentPath, attachment.buffer, {
      contentType: attachment.type,
      upsert: false
    });
    if (uploadError) throw uploadError;
  }
  const { data, error } = await client.from(channel.table)
    .insert({
      id: messageId,
      ...channel.row(contact),
      sender_id: viewer.id,
      body,
      attachment_path: attachmentPath,
      attachment_name: attachment?.name || null,
      attachment_type: attachment?.type || null,
      attachment_size: attachment?.size || null
    })
    .select(channel.fields)
    .single();
  if (error) {
    if (attachmentPath) {
      const { error: cleanupError } = await client.storage.from(channel.bucket).remove([attachmentPath]);
      if (cleanupError) console.error(`Could not remove orphaned ${channel.table} attachment:`, cleanupError);
    }
    throw error;
  }
  return {
    contact,
    message: {
      id: data.id,
      body: data.body,
      created_at: data.created_at,
      read_at: data.read_at,
      from_me: true,
      ...(attachment ? { attachment: { name: attachment.name, type: attachment.type, size: attachment.size } } : {})
    },
    preview: body || (attachment ? `[Đính kèm: ${attachment.name}]` : '')
  };
}

const getThreadUpdates = (viewer, studentId, otherId, after) => threadUpdates(PARENT_CHANNEL, viewer, studentId, otherId, after);
const getThread = (viewer, studentId, otherId) => fullThread(PARENT_CHANNEL, viewer, studentId, otherId);

async function sendMessage(viewer, studentId, otherId, rawBody, rawAttachment) {
  const { contact, message, preview } = await send(PARENT_CHANNEL, viewer, studentId, otherId, rawBody, rawAttachment);
  const sender = viewer.role === 'parent' ? contact.parent : contact.teacher;
  notifyMessage({
    senderName: sender.full_name,
    senderRole: viewer.role,
    studentName: contact.student.full_name,
    teacherName: contact.teacher.full_name,
    body: preview
  }).catch((emailError) => {
    console.error('Gmail notification promise failed:', emailError);
  });
  return message;
}

// Học sinh–giáo viên: studentId và teacherId luôn là hai đầu của cuộc trò chuyện.
const getStudentThreadUpdates = (viewer, studentId, teacherId, after) => threadUpdates(STUDENT_CHANNEL, viewer, studentId, teacherId, after);
const getStudentThread = (viewer, studentId, teacherId) => fullThread(STUDENT_CHANNEL, viewer, studentId, teacherId);

async function sendStudentMessage(viewer, studentId, teacherId, rawBody, rawAttachment) {
  const { message } = await send(STUDENT_CHANNEL, viewer, studentId, teacherId, rawBody, rawAttachment);
  return message;
}

module.exports = {
  listThreads, countUnread, clearContactsCache,
  getThread, getThreadUpdates, sendMessage,
  getStudentThread, getStudentThreadUpdates, sendStudentMessage
};
