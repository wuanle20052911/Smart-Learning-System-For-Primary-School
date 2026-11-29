import React, { useEffect, useState } from 'react';

const actionLabels = {
  'teacher.created': 'Tạo giáo viên',
  'account.disabled': 'Khóa tài khoản',
  'account.enabled': 'Mở tài khoản',
  'class.created': 'Tạo lớp',
  'class.updated': 'Sửa lớp',
  'class.student_added': 'Thêm học sinh vào lớp',
  'class.student_removed': 'Gỡ học sinh khỏi lớp',
  'parent_student_link.created': 'Liên kết phụ huynh',
  'parent_student_link.removed': 'Gỡ liên kết phụ huynh',
  'ai.enabled': 'Bật AI',
  'ai.disabled': 'Tắt AI',
  'subject.created': 'Tạo môn học',
  'subject.updated': 'Sửa môn học',
  'subject.deleted': 'Xóa môn học',
  'topic.created': 'Tạo chủ đề',
  'skill.created': 'Tạo kỹ năng',
  'access.denied': 'Truy cập bị từ chối'
};

const initialFilters = { search: '', from: '', to: '', action: '', decision: '' };

function describeDetails(details) {
  if (!details || typeof details !== 'object') return '';
  return Object.entries(details)
    .map(([key, value]) => `${key.replace(/_/g, ' ')}: ${String(value ?? '—')}`)
    .join(' · ');
}

function formatTimestamp(value) {
  const timestamp = new Date(value);
  return Number.isNaN(timestamp.getTime()) ? '—' : timestamp.toLocaleString('vi-VN');
}

function dateBoundary(value, endOfDay) {
  const [year, month, day] = value.split('-').map(Number);
  return new Date(
    year,
    month - 1,
    day,
    endOfDay ? 23 : 0,
    endOfDay ? 59 : 0,
    endOfDay ? 59 : 0,
    endOfDay ? 999 : 0
  ).toISOString();
}

export default function AdminAuditLog({ api }) {
  const [logs, setLogs] = useState([]);
  const [filters, setFilters] = useState(initialFilters);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = async (activeFilters = filters) => {
    setLoading(true);
    setError('');
    const query = new URLSearchParams({ limit: '200' });
    if (activeFilters.from) query.set('from', dateBoundary(activeFilters.from, false));
    if (activeFilters.to) query.set('to', dateBoundary(activeFilters.to, true));
    ['action', 'decision'].forEach((key) => {
      if (activeFilters[key]) query.set(key, activeFilters[key]);
    });
    try {
      const result = await api(`/api/admin/audit-logs?${query.toString()}`);
      setLogs(result.logs || []);
    } catch (loadError) {
      setError(loadError.message || 'Không thể tải nhật ký quản trị.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(initialFilters); }, []);

  const submitFilters = (event) => {
    event.preventDefault();
    load(filters);
  };
  const clearFilters = () => {
    setFilters(initialFilters);
    load(initialFilters);
  };
  const hasFilters = Object.values(filters).some(Boolean);
  const visibleLogs = logs.filter((log) => {
    const text = `${log.actor_name || ''} ${log.actor_email || ''} ${log.actor_id || ''}`.toLocaleLowerCase();
    return text.includes(filters.search.trim().toLocaleLowerCase());
  });

  return <section className="admin-audit-page">
    <div className="admin-audit-heading">
      <div>
        <div className="admin-breadcrumb">Quản trị hệ thống <span>/</span> Bảo mật <span>/</span> Nhật ký</div>
        <h2>Audit Log</h2>
        <p>Tra cứu thao tác quản trị và các lần truy cập API bị từ chối.</p>
      </div>
      <button className="secondary-action" type="button" onClick={() => load(filters)} disabled={loading}>Làm mới</button>
    </div>

    <form className="admin-audit-filters" onSubmit={submitFilters}>
      <label className="admin-audit-search">Tìm người dùng
        <input
          type="search"
          placeholder="Tên, email hoặc ID người dùng"
          value={filters.search}
          onChange={(event) => setFilters((current) => ({ ...current, search: event.target.value }))}
        />
      </label>
      <label>Từ ngày<input type="date" value={filters.from} onChange={(event) => setFilters((current) => ({ ...current, from: event.target.value }))} /></label>
      <label>Đến ngày<input type="date" value={filters.to} onChange={(event) => setFilters((current) => ({ ...current, to: event.target.value }))} /></label>
      <label>Thao tác
        <select value={filters.action} onChange={(event) => setFilters((current) => ({ ...current, action: event.target.value }))}>
          <option value="">Tất cả thao tác</option>
          {Object.entries(actionLabels).map(([value, label]) => <option value={value} key={value}>{label}</option>)}
        </select>
      </label>
      <label>Kết quả
        <select value={filters.decision} onChange={(event) => setFilters((current) => ({ ...current, decision: event.target.value }))}>
          <option value="">Tất cả kết quả</option>
          <option value="permitted">Được phép</option>
          <option value="denied">Bị từ chối</option>
        </select>
      </label>
      <div className="admin-audit-actions">
        <button className="primary" type="submit" disabled={loading}>Lọc nhật ký</button>
        <button className="secondary-action" type="button" onClick={clearFilters} disabled={loading || !hasFilters}>Xóa bộ lọc</button>
      </div>
    </form>

    {error && <p className="message error" role="alert">{error}</p>}
    <div className="admin-audit-table-wrap">
      <table className="admin-audit-table">
        <thead><tr><th>Thời gian</th><th>Người dùng</th><th>Thao tác</th><th>Tài nguyên</th><th>Phạm vi</th><th>Kết quả</th></tr></thead>
        <tbody>
          {loading ? <tr><td colSpan="6">Đang tải nhật ký...</td></tr> : visibleLogs.map((log) => <tr key={log.id}>
            <td>{formatTimestamp(log.created_at)}</td>
            <td>{log.actor_name || 'Tài khoản không còn tồn tại'}<small>{log.actor_email || log.actor_id}</small></td>
            <td>{actionLabels[log.action] || log.action}</td>
            <td>{log.target_type}{log.target_id ? ` · ${log.target_id}` : ''}<small>{describeDetails(log.details)}</small></td>
            <td>Toàn hệ thống</td>
            <td><span className={`admin-audit-decision ${log.decision === 'denied' ? 'denied' : 'permitted'}`}>
              {log.decision === 'denied' ? 'DENIED' : 'PERMITTED'}
            </span></td>
          </tr>)}
          {!loading && !visibleLogs.length && <tr><td colSpan="6">
            {!logs.length && !hasFilters
              ? 'Chưa có nhật ký nào. Các thao tác trước khi bật audit log không được ghi ngược trở lại.'
              : 'Không tìm thấy nhật ký phù hợp. Hãy thử xóa bộ lọc hoặc chọn khoảng thời gian khác.'}
          </td></tr>}
        </tbody>
      </table>
    </div>
    <p className="admin-audit-note">Tối đa 200 bản ghi được tải cho mỗi lần tra cứu. Nhật ký chỉ hiển thị với quản trị viên; dữ liệu chỉ được ghi từ sau khi áp dụng migration audit log.</p>
  </section>;
}
