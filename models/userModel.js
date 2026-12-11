const { getSupabaseClient } = require('./supabaseClient');
const { getSupabaseAdminClient } = require('./supabaseAdminClient');

async function signIn(email, password) {
  const client = getSupabaseClient();
  const { data, error } = await client.auth.signInWithPassword({ email, password });
  if (error) throw error;

  const { data: profile, error: profileError } = await getSupabaseClient(data.session.access_token)
    .from('users')
    .select('id, email, full_name, gender, birth_date, avatar_url, phone_number, role')
    .eq('id', data.user.id)
    .single();
  if (profileError) throw profileError;

  data.profile = profile;
  return data;
}

async function updateProfile(accessToken, userId, profile) {
  const { data, error } = await getSupabaseClient(accessToken)
    .from('users')
    .update(profile)
    .eq('id', userId)
    .select('id, email, full_name, gender, birth_date, avatar_url, phone_number, role')
    .single();
  if (error) throw error;
  return data;
}

async function changePassword(accessToken, newPassword) {
  const { data, error } = await getSupabaseClient(accessToken)
    .auth.updateUser({ password: newPassword });
  if (error) throw error;
  return data.user;
}

async function getClass(accessToken, studentId) {
  const { data, error } = await getSupabaseClient(accessToken)
    .from('class_members')
    .select('classes(name, grade)')
    .eq('student_id', studentId)
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  return data?.classes || null;
}

async function createTeacher(email, password, fullName) {
  const client = getSupabaseAdminClient();
  const { data, error } = await client.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { full_name: fullName }
  });
  if (error) throw error;

  const { data: profile, error: profileError } = await client
    .from('users')
    .update({ full_name: fullName, role: 'teacher' })
    .eq('id', data.user.id)
    .select('id, email, full_name, role')
    .single();
  if (profileError) {
    await client.auth.admin.deleteUser(data.user.id);
    throw profileError;
  }
  return profile;
}

async function registerParent(email, password, fullName) {
  const adminClient = getSupabaseAdminClient();
  const { data, error } = await getSupabaseClient().auth.signUp({
    email,
    password,
    options: { data: { full_name: fullName } }
  });
  if (error) throw error;
  if (!data.user) throw new Error('Không tạo được tài khoản phụ huynh.');

  const { data: profile, error: profileError } = await adminClient
    .from('users')
    .update({ role: 'parent' })
    .eq('id', data.user.id)
    .select('id, email, full_name, role')
    .single();
  if (profileError) {
    const { error: rollbackError } = await adminClient.auth.admin.deleteUser(data.user.id);
    if (rollbackError) console.error('Could not roll back parent account registration:', rollbackError);
    throw profileError;
  }
  return { ...data, profile };
}

async function listManagedUsers() {
  const client = getSupabaseAdminClient();
  const perPage = 1000;
  const authUsers = [];
  for (let page = 1; ; page += 1) {
    const { data, error } = await client.auth.admin.listUsers({ page, perPage });
    if (error) throw error;
    const users = data.users || [];
    authUsers.push(...users);
    if (users.length < perPage) break;
  }
  if (!authUsers.length) return [];

  const profiles = [];
  for (let offset = 0; offset < authUsers.length; offset += 500) {
    const userIds = authUsers.slice(offset, offset + 500).map((user) => user.id);
    const { data, error } = await client
      .from('users')
      .select('id, email, full_name, role')
      .in('id', userIds)
      .in('role', ['student', 'parent', 'teacher'])
      .order('full_name');
    if (error) throw error;
    profiles.push(...(data || []));
  }

  const authUserById = new Map(authUsers.map((user) => [user.id, user]));
  const [classes, members, links] = await Promise.all([
    fetchAllRows(() => client.from('classes').select('id, name, grade, assigned_teacher_id').order('name')),
    fetchAllRows(() => client.from('class_members').select('class_id, student_id')),
    fetchAllRows(() => client.from('parent_student_links').select('parent_id, student_id'))
  ]);
  return attachClasses(profiles, classes, members, links).map((profile) => {
    const authUser = authUserById.get(profile.id);
    const bannedUntil = authUser?.banned_until || null;
    return {
      ...profile,
      disabled: Boolean(bannedUntil && new Date(bannedUntil).getTime() > Date.now()),
      banned_until: bannedUntil
    };
  });
}

// Đọc hết các dòng theo trang 1000 dòng (giới hạn mặc định của Supabase).
async function fetchAllRows(buildQuery, pageSize = 1000) {
  const rows = [];
  for (let from = 0; ; from += pageSize) {
    const { data, error } = await buildQuery().range(from, from + pageSize - 1);
    if (error) throw error;
    rows.push(...(data || []));
    if (!data || data.length < pageSize) return rows;
  }
}

// Gắn lớp cho từng tài khoản để admin lọc theo lớp:
// học sinh theo lớp đang học, giáo viên theo lớp được phân công, phụ huynh theo lớp của con.
function attachClasses(profiles, classes = [], members = [], links = []) {
  const classById = new Map(classes.map((item) => [item.id, { id: item.id, name: item.name, grade: item.grade }]));
  const classIdsByStudent = new Map();
  for (const member of members) {
    if (!classById.has(member.class_id)) continue;
    const ids = classIdsByStudent.get(member.student_id) || new Set();
    ids.add(member.class_id);
    classIdsByStudent.set(member.student_id, ids);
  }
  const childIdsByParent = new Map();
  for (const link of links) {
    const ids = childIdsByParent.get(link.parent_id) || new Set();
    ids.add(link.student_id);
    childIdsByParent.set(link.parent_id, ids);
  }
  const sortClasses = (ids) => [...ids].map((id) => classById.get(id)).filter(Boolean)
    .sort((left, right) => left.name.localeCompare(right.name, 'vi', { numeric: true }));

  return profiles.map((profile) => {
    const ids = new Set();
    if (profile.role === 'student') {
      for (const id of classIdsByStudent.get(profile.id) || []) ids.add(id);
    } else if (profile.role === 'teacher') {
      for (const item of classes) if (item.assigned_teacher_id === profile.id) ids.add(item.id);
    } else if (profile.role === 'parent') {
      for (const childId of childIdsByParent.get(profile.id) || []) {
        for (const id of classIdsByStudent.get(childId) || []) ids.add(id);
      }
    }
    return { ...profile, classes: sortClasses(ids) };
  });
}

async function setManagedUserDisabled(userId, disabled) {
  const client = getSupabaseAdminClient();
  const { data: profile, error: profileError } = await client
    .from('users')
    .select('id, email, full_name, role')
    .eq('id', userId)
    .maybeSingle();
  if (profileError) throw profileError;
  if (!profile || !['student', 'parent', 'teacher'].includes(profile.role)) {
    throw new Error('Không tìm thấy tài khoản học sinh, phụ huynh hoặc giáo viên.');
  }

  const { data, error } = await client.auth.admin.updateUserById(userId, {
    ban_duration: disabled ? '876000h' : 'none'
  });
  if (error) throw error;
  const bannedUntil = data.user?.banned_until || null;
  return {
    ...profile,
    disabled: Boolean(bannedUntil && new Date(bannedUntil).getTime() > Date.now()),
    banned_until: bannedUntil
  };
}

// Admin đặt mật khẩu mới cho học sinh, phụ huynh hoặc giáo viên (không áp dụng cho tài khoản admin).
async function resetManagedUserPassword(userId, password) {
  const client = getSupabaseAdminClient();
  const { data: profile, error: profileError } = await client
    .from('users')
    .select('id, email, full_name, role')
    .eq('id', userId)
    .maybeSingle();
  if (profileError) throw profileError;
  if (!profile || !['student', 'parent', 'teacher'].includes(profile.role)) {
    throw new Error('Không tìm thấy tài khoản học sinh, phụ huynh hoặc giáo viên.');
  }

  const { error } = await client.auth.admin.updateUserById(userId, { password });
  if (error) throw error;
  return profile;
}

async function registerStudent(email, password, fullName) {
  const { data, error } = await getSupabaseClient().auth.signUp({
    email,
    password,
    options: { data: { full_name: fullName } }
  });
  if (error) throw error;
  return data;
}

module.exports = { attachClasses, signIn, registerStudent, registerParent, createTeacher, listManagedUsers, setManagedUserDisabled, resetManagedUserPassword, updateProfile, changePassword, getClass };
