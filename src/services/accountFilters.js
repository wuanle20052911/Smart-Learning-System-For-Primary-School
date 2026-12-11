// Lọc danh sách tài khoản trong trang admin theo vai trò, lớp, trạng thái và từ khóa.
export const NO_CLASS = 'none';
export const ALL = 'all';

export const ROLE_LABELS = { student: 'Học sinh', parent: 'Phụ huynh', teacher: 'Giáo viên' };

// Bỏ dấu để gõ "nguyen van an" vẫn tìm ra "Nguyễn Văn An".
export function normalizeSearch(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .trim();
}

// Các lớp xuất hiện trong danh sách, kèm số tài khoản của mỗi lớp (theo vai trò đang chọn).
export function buildClassOptions(users, role = ALL) {
  const scoped = role === ALL ? users : users.filter((user) => user.role === role);
  const byId = new Map();
  let withoutClass = 0;
  for (const user of scoped) {
    const classes = user.classes || [];
    if (!classes.length) withoutClass += 1;
    for (const item of classes) {
      const entry = byId.get(item.id) || { ...item, count: 0 };
      entry.count += 1;
      byId.set(item.id, entry);
    }
  }
  const options = [...byId.values()].sort((left, right) => left.name.localeCompare(right.name, 'vi', { numeric: true }));
  return { options, withoutClass, total: scoped.length };
}

export function filterAccounts(users, { role = ALL, classId = ALL, status = ALL, query = '' } = {}) {
  const needle = normalizeSearch(query);
  return users.filter((user) => {
    if (role !== ALL && user.role !== role) return false;
    const classes = user.classes || [];
    if (classId === NO_CLASS && classes.length) return false;
    if (classId !== ALL && classId !== NO_CLASS && !classes.some((item) => item.id === classId)) return false;
    if (status === 'active' && user.disabled) return false;
    if (status === 'disabled' && !user.disabled) return false;
    if (!needle) return true;
    return normalizeSearch(`${user.full_name || ''} ${user.email || ''}`).includes(needle);
  });
}
