const { getSupabaseAdminClient } = require('./supabaseAdminClient');
const { buildContacts, summarizeThreads, findContact, normalizeMessageBody, createTtlCache } = require('../services/messaging');
const { notifyMessage } = require('../services/emailNotification');

const MESSAGE_FIELDS = 'id,student_id,parent_id,teacher_id,sender_id,body,created_at,read_at';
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

function cachedContacts(client, viewer, options) {
  return contactsCache.get(`${viewer.role}:${viewer.id}`, () => loadContacts(client, viewer), options);
}

async function resolveContact(client, viewer, studentId, otherId) {
  const contact = findContact(await cachedContacts(client, viewer), viewer, studentId, otherId)
    || findContact(await cachedContacts(client, viewer, { fresh: true }), viewer, studentId, otherId);
  if (!contact) throw forbidden();
  return contact;
}

function clearContactsCache() {
  contactsCache.clear();
}

async function listThreads(viewer) {
  const client = getSupabaseAdminClient();
  const column = viewer.role === 'parent' ? 'parent_id' : 'teacher_id';
  // Danh bạ và tin nhắn không phụ thuộc nhau nên tải song song.
  const [contacts, { data: messages, error }] = await Promise.all([
    cachedContacts(client, viewer),
    client.from('parent_teacher_messages')
      .select(MESSAGE_FIELDS)
      .eq(column, viewer.id)
      .order('created_at', { ascending: false })
      .limit(3000)
  ]);
  if (error) throw error;
  if (!contacts.length) return [];
  return summarizeThreads(contacts, messages || [], viewer.id);
}

async function countUnread(viewer) {
  if (!['parent', 'teacher'].includes(viewer.role)) return 0;
  const column = viewer.role === 'parent' ? 'parent_id' : 'teacher_id';
  const { count, error } = await getSupabaseAdminClient().from('parent_teacher_messages')
    .select('id', { count: 'exact', head: true })
    .eq(column, viewer.id)
    .neq('sender_id', viewer.id)
    .is('read_at', null);
  if (error) throw error;
  return count || 0;
}

function threadQuery(client, contact) {
  return client.from('parent_teacher_messages')
    .select(MESSAGE_FIELDS)
    .eq('student_id', contact.student.id)
    .eq('parent_id', contact.parent.id)
    .eq('teacher_id', contact.teacher.id);
}

const publicMessage = (message, viewerId) => ({
  id: message.id,
  body: message.body,
  created_at: message.created_at,
  read_at: message.read_at,
  from_me: message.sender_id === viewerId
});

async function markRead(client, viewer, messages) {
  const unreadIds = messages.filter((message) => message.sender_id !== viewer.id && !message.read_at).map((message) => message.id);
  if (!unreadIds.length) return;
  const readAt = new Date().toISOString();
  const { error } = await client.from('parent_teacher_messages')
    .update({ read_at: readAt }).in('id', unreadIds);
  if (error) throw error;
  messages.forEach((message) => { if (unreadIds.includes(message.id)) message.read_at = readAt; });
}

// Chỉ lấy tin từ mốc `after` trở đi (kèm trạng thái "đã xem" của tin cuối mình gửi) để hỏi tin mới thật nhẹ.
async function getThreadUpdates(viewer, studentId, otherId, after) {
  const client = getSupabaseAdminClient();
  const contact = await resolveContact(client, viewer, studentId, otherId);
  const [{ data, error }, { data: mine, error: mineError }] = await Promise.all([
    threadQuery(client, contact)
      .gte('created_at', after)
      .order('created_at', { ascending: true })
      .limit(THREAD_PAGE),
    threadQuery(client, contact)
      .eq('sender_id', viewer.id)
      .order('created_at', { ascending: false })
      .limit(1)
  ]);
  if (error) throw error;
  if (mineError) throw mineError;
  const messages = data || [];
  await markRead(client, viewer, messages);
  const latestMine = mine?.[0];
  return {
    messages: messages.map((message) => publicMessage(message, viewer.id)),
    latest_mine: latestMine ? { id: latestMine.id, read_at: latestMine.read_at } : null
  };
}

async function getThread(viewer, studentId, otherId) {
  const client = getSupabaseAdminClient();
  const contact = await resolveContact(client, viewer, studentId, otherId);

  const { data, error } = await threadQuery(client, contact)
    .order('created_at', { ascending: false })
    .limit(THREAD_PAGE);
  if (error) throw error;
  const messages = (data || []).reverse();

  await markRead(client, viewer, messages);

  return {
    contact,
    messages: messages.map((message) => publicMessage(message, viewer.id)),
    truncated: messages.length === THREAD_PAGE
  };
}

async function sendMessage(viewer, studentId, otherId, rawBody) {
  const body = normalizeMessageBody(rawBody);
  const client = getSupabaseAdminClient();
  const contact = await resolveContact(client, viewer, studentId, otherId);
  const { data, error } = await client.from('parent_teacher_messages')
    .insert({
      student_id: contact.student.id,
      parent_id: contact.parent.id,
      teacher_id: contact.teacher.id,
      sender_id: viewer.id,
      body
    })
    .select(MESSAGE_FIELDS)
    .single();
  if (error) throw error;
  const sender = viewer.role === 'parent'
    ? contact.parent
    : contact.teacher;
  notifyMessage({
    senderName: sender.full_name,
    senderRole: viewer.role,
    studentName: contact.student.full_name,
    teacherName: contact.teacher.full_name,
    body
  }).catch((emailError) => {
    console.error('Gmail notification promise failed:', emailError);
  });
  return { id: data.id, body: data.body, created_at: data.created_at, read_at: data.read_at, from_me: true };
}

module.exports = { listThreads, countUnread, getThread, getThreadUpdates, sendMessage, clearContactsCache };
