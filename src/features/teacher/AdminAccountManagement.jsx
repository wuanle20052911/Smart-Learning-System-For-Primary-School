import React, { useEffect, useMemo, useState } from 'react';
import SystemIcon from '../../components/SystemIcon.jsx';
import { friendlyErrorMessage } from '../../services/errorMessages.js';
import { generateTemporaryPassword } from '../../services/passwordChange.js';
import { ALL, NO_CLASS, ROLE_LABELS, buildClassOptions, filterAccounts } from '../../services/accountFilters.js';

function AccountTable({ users, loading, updatingId, onToggle, onResetPassword }) {
  if (loading) return <p className="account-table-empty">Đang tải danh sách...</p>;
  if (!users.length) return <p className="account-table-empty">Không có tài khoản nào khớp bộ lọc.</p>;
  return <div className="account-table-wrap">
    <table className="account-table">
      <thead><tr><th>Họ tên</th><th>Vai trò</th><th>Lớp</th><th>Trạng thái</th><th aria-label="Thao tác"></th></tr></thead>
      <tbody>
        {users.map((user) => <tr key={user.id} className={user.disabled ? 'is-disabled' : ''}>
          <td><strong>{user.full_name || 'Chưa cập nhật tên'}</strong><small>{user.email}</small></td>
          <td><span className={`role-badge role-${user.role}`}>{ROLE_LABELS[user.role] || user.role}</span></td>
          <td>{user.classes?.length ? user.classes.map((item) => <span className="class-chip" key={item.id}>{item.name}</span>) : <span className="muted">Chưa xếp lớp</span>}</td>
          <td><span className={`status-badge ${user.disabled ? 'locked' : 'active'}`}>{user.disabled ? 'Đã khóa' : 'Hoạt động'}</span></td>
          <td>
            <div className="managed-account-actions">
              <button className="account-action" type="button" disabled={updatingId === user.id} onClick={() => onResetPassword(user)} title="Đặt lại mật khẩu">
                <SystemIcon name="unlock" />Đặt lại mật khẩu
              </button>
              <button className={`account-action ${user.disabled ? 'enable' : 'danger'}`} type="button" disabled={updatingId === user.id} onClick={() => onToggle(user)}>
                <SystemIcon name={user.disabled ? 'check-circle' : 'shield'} />{updatingId === user.id ? 'Đang cập nhật...' : user.disabled ? 'Mở khóa' : 'Khóa'}
              </button>
            </div>
          </td>
        </tr>)}
      </tbody>
    </table>
  </div>;
}

function FilterButtons({ label, value, options, onChange }) {
  return <div className="account-filter-group" role="group" aria-label={label}>
    <span>{label}</span>
    <div>
      {options.map((option) => <button
        key={option.value}
        type="button"
        className={`filter-chip${value === option.value ? ' active' : ''}`}
        aria-pressed={value === option.value}
        onClick={() => onChange(option.value)}
      >
        {option.label}{option.count !== undefined && <b>{option.count}</b>}
      </button>)}
    </div>
  </div>;
}

export default function AdminAccountManagement({ api, onError }) {
  const [users, setUsers] = useState([]);
  const [links, setLinks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState('');
  const [savingLink, setSavingLink] = useState(false);
  const [error, setError] = useState('');
  const [resetResult, setResetResult] = useState(null);
  const [copied, setCopied] = useState(false);
  const [roleFilter, setRoleFilter] = useState(ALL);
  const [classFilter, setClassFilter] = useState(ALL);
  const [statusFilter, setStatusFilter] = useState(ALL);
  const [query, setQuery] = useState('');

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const [userData, linkData] = await Promise.all([
        api('/api/auth/users'),
        api('/api/parents/links')
      ]);
      setUsers(userData.users || []);
      setLinks(linkData.links || []);
    } catch (loadError) {
      setError(friendlyErrorMessage(loadError));
      onError?.('Không thể tải danh sách tài khoản', friendlyErrorMessage(loadError));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const toggleAccount = async (user) => {
    const action = user.disabled ? 'mở khóa' : 'khóa';
    if (!window.confirm(`Bạn có chắc muốn ${action} tài khoản ${user.full_name || user.email}?`)) return;
    setUpdatingId(user.id);
    setError('');
    try {
      const result = await api(`/api/auth/users/${encodeURIComponent(user.id)}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ disabled: !user.disabled })
      });
      setUsers((current) => current.map((item) => item.id === result.user.id ? result.user : item));
    } catch (updateError) {
      setError(friendlyErrorMessage(updateError));
      onError?.('Không thể cập nhật trạng thái tài khoản', friendlyErrorMessage(updateError));
    } finally {
      setUpdatingId('');
    }
  };

  const resetPassword = async (user) => {
    const name = user.full_name || user.email;
    const suggested = generateTemporaryPassword();
    const password = window.prompt(`Đặt mật khẩu tạm cho ${name}.\nBạn có thể giữ mật khẩu gợi ý hoặc sửa lại (ít nhất 6 ký tự):`, suggested);
    if (password === null) return;
    if (password.trim().length < 6) {
      setError('Mật khẩu tạm cần ít nhất 6 ký tự.');
      return;
    }
    setUpdatingId(user.id);
    setError('');
    setResetResult(null);
    setCopied(false);
    try {
      const result = await api(`/api/auth/users/${encodeURIComponent(user.id)}/password-reset`, {
        method: 'POST',
        body: JSON.stringify({ password: password.trim() })
      });
      setResetResult({ name, email: user.email, password: result.temporaryPassword });
    } catch (resetError) {
      setError(friendlyErrorMessage(resetError, 'Không thể đặt lại mật khẩu.'));
      onError?.('Không thể đặt lại mật khẩu', friendlyErrorMessage(resetError, 'Không thể đặt lại mật khẩu.'));
    } finally {
      setUpdatingId('');
    }
  };

  const copyPassword = async () => {
    try {
      await navigator.clipboard.writeText(resetResult.password);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

  const createLink = async (event) => {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    setSavingLink(true);
    setError('');
    try {
      await api('/api/parents/links', {
        method: 'POST',
        body: JSON.stringify({ parent_id: form.get('parentId'), student_id: form.get('studentId') })
      });
      formElement.reset();
      await load();
    } catch (linkError) {
      setError(friendlyErrorMessage(linkError));
      onError?.('Không thể tạo liên kết phụ huynh', friendlyErrorMessage(linkError));
    } finally {
      setSavingLink(false);
    }
  };

  const removeLink = async (link) => {
    const childName = link.student?.full_name || link.student?.email || 'học sinh';
    const parentName = link.parent?.full_name || link.parent?.email || 'phụ huynh';
    if (!window.confirm(`Gỡ liên kết giữa ${parentName} và ${childName}?`)) return;
    setError('');
    try {
      await api(`/api/parents/links/${encodeURIComponent(link.parent_id)}/${encodeURIComponent(link.student_id)}`, { method: 'DELETE' });
      setLinks((current) => current.filter((item) => item.parent_id !== link.parent_id || item.student_id !== link.student_id));
    } catch (linkError) {
      setError(friendlyErrorMessage(linkError));
      onError?.('Không thể gỡ liên kết phụ huynh', friendlyErrorMessage(linkError));
    }
  };

  const parents = users.filter((user) => user.role === 'parent');
  const students = users.filter((user) => user.role === 'student');
  const roleOptions = [
    { value: ALL, label: 'Tất cả', count: users.length },
    ...['student', 'parent', 'teacher'].map((role) => ({ value: role, label: ROLE_LABELS[role], count: users.filter((user) => user.role === role).length }))
  ];
  const classInfo = useMemo(() => buildClassOptions(users, roleFilter), [users, roleFilter]);
  const classOptions = [
    { value: ALL, label: 'Tất cả lớp', count: classInfo.total },
    ...classInfo.options.map((item) => ({ value: item.id, label: item.name, count: item.count })),
    ...(classInfo.withoutClass ? [{ value: NO_CLASS, label: 'Chưa xếp lớp', count: classInfo.withoutClass }] : [])
  ];
  const visibleUsers = useMemo(
    () => filterAccounts(users, { role: roleFilter, classId: classFilter, status: statusFilter, query }),
    [users, roleFilter, classFilter, statusFilter, query]
  );
  const hasFilter = roleFilter !== ALL || classFilter !== ALL || statusFilter !== ALL || query.trim();
  const changeRole = (role) => {
    setRoleFilter(role);
    // Lớp đang chọn có thể không còn tài khoản nào thuộc vai trò mới.
    const stillValid = classFilter === ALL || buildClassOptions(users, role).options.some((item) => item.id === classFilter)
      || (classFilter === NO_CLASS && buildClassOptions(users, role).withoutClass > 0);
    if (!stillValid) setClassFilter(ALL);
  };
  const clearFilters = () => { setRoleFilter(ALL); setClassFilter(ALL); setStatusFilter(ALL); setQuery(''); };

  return <section className="dashboard-card quick-management">
    <div className="card-heading"><h2>Danh sách tài khoản</h2><button className="account-action" type="button" onClick={load} disabled={loading}>{loading ? 'Đang tải...' : 'Làm mới'}</button></div>
    {error && <p className="message error" role="alert">{error}</p>}
    {resetResult && <div className="password-reset-result" role="status">
      <div>
        <strong>Đã đặt lại mật khẩu cho {resetResult.name}</strong>
        <small>Email đăng nhập: {resetResult.email}</small>
        <p>Mật khẩu tạm: <code>{resetResult.password}</code></p>
        <small>Mật khẩu chỉ hiện một lần. Hãy gửi cho người dùng và nhắc họ đổi lại ở mục Đổi mật khẩu sau khi đăng nhập.</small>
      </div>
      <div className="managed-account-actions">
        <button className="account-action" type="button" onClick={copyPassword}>{copied ? 'Đã sao chép' : 'Sao chép'}</button>
        <button className="account-action" type="button" onClick={() => setResetResult(null)}>Đóng</button>
      </div>
    </div>}
    <section className="card account-directory">
      <div className="account-toolbar">
        <label className="account-search">
          <SystemIcon name="search" />
          <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Tìm tên hoặc email…" title="Gõ không dấu cũng tìm được" aria-label="Tìm tài khoản" />
        </label>
        <label className="account-select">
          <span>Lớp</span>
          <select value={classFilter} onChange={(event) => setClassFilter(event.target.value)} aria-label="Lọc theo lớp">
            {classOptions.map((option) => <option key={option.value} value={option.value}>{option.label} ({option.count})</option>)}
          </select>
        </label>
        <label className="account-select">
          <span>Trạng thái</span>
          <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} aria-label="Lọc theo trạng thái">
            <option value={ALL}>Tất cả</option>
            <option value="active">Hoạt động</option>
            <option value="disabled">Đã khóa</option>
          </select>
        </label>
        {hasFilter && <button className="account-action" type="button" onClick={clearFilters}>Xóa bộ lọc</button>}
      </div>
      <FilterButtons label="Vai trò" value={roleFilter} options={roleOptions} onChange={changeRole} />
      {!loading && <p className="account-result-count">Hiển thị {visibleUsers.length} / {users.length} tài khoản</p>}
      <AccountTable users={visibleUsers} loading={loading} updatingId={updatingId} onToggle={toggleAccount} onResetPassword={resetPassword} />
    </section>
    <section className="card parent-link-management">
      <h2>Liên kết phụ huynh với học sinh</h2>
      <p>Chỉ quản trị viên mới có thể tạo hoặc gỡ liên kết. Phụ huynh chỉ xem được học sinh được liên kết tại đây.</p>
      <form className="parent-link-form" onSubmit={createLink}>
        <label>Phụ huynh<select name="parentId" required disabled={loading || !parents.length}><option value="">Chọn phụ huynh</option>{parents.map((parent) => <option value={parent.id} key={parent.id}>{parent.full_name} · {parent.email}</option>)}</select></label>
        <label>Học sinh<select name="studentId" required disabled={loading || !students.length}><option value="">Chọn học sinh</option>{students.map((student) => <option value={student.id} key={student.id}>{student.full_name} · {student.email}</option>)}</select></label>
        <button className="primary" type="submit" disabled={savingLink || loading || !parents.length || !students.length}>{savingLink ? 'Đang liên kết...' : 'Tạo liên kết'}</button>
      </form>
      {links.length ? <div className="managed-classes">{links.map((link) => <article className="managed-class-row" key={`${link.parent_id}-${link.student_id}`}>
        <div><strong>{link.parent?.full_name || 'Phụ huynh'}</strong><small>{link.parent?.email || '—'} ↔ {link.student?.full_name || 'Học sinh'} · {link.student?.email || '—'}</small><small>Liên kết ngày {new Date(link.linked_at).toLocaleDateString('vi-VN')}</small></div>
        <button className="account-action danger" type="button" onClick={() => removeLink(link)}><SystemIcon name="delete" />Gỡ liên kết</button>
      </article>)}</div> : !loading && <p>Chưa có liên kết phụ huynh–học sinh.</p>}
    </section>
  </section>;
}
