import React, { useEffect, useState } from 'react';
import SystemIcon from '../../components/SystemIcon.jsx';
import { friendlyErrorMessage } from '../../services/errorMessages.js';

const roleLabels = { student: 'Học sinh', parent: 'Phụ huynh', teacher: 'Giáo viên', admin: 'Quản trị viên' };
const initialFilters = { search: '', from: '', to: '', source: '' };

function formatTimestamp(value) {
  const timestamp = new Date(value);
  return Number.isNaN(timestamp.getTime()) ? '—' : timestamp.toLocaleString('vi-VN');
}

function dateBoundary(value, endOfDay) {
  const [year, month, day] = value.split('-').map(Number);
  return new Date(year, month - 1, day, endOfDay ? 23 : 0, endOfDay ? 59 : 0, endOfDay ? 59 : 0, endOfDay ? 999 : 0).toISOString();
}

// Nhật ký lỗi người dùng gặp phải: lỗi máy chủ, lỗi kỹ thuật đã được ẩn và màn hình bị sập.
export default function AdminErrorLog({ api }) {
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
    if (activeFilters.source) query.set('source', activeFilters.source);
    try {
      const result = await api(`/api/admin/error-logs?${query.toString()}`);
      setLogs(result.logs || []);
    } catch (loadError) {
      setError(friendlyErrorMessage(loadError, 'Không thể tải nhật ký lỗi.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(initialFilters); }, []);

  const hasFilters = Object.values(filters).some(Boolean);
  const keyword = filters.search.trim().toLocaleLowerCase();
  const visibleLogs = logs.filter((log) => `${log.user_name || ''} ${log.user_email || ''} ${log.user_id || ''} ${log.path || ''} ${log.message || ''}`
    .toLocaleLowerCase().includes(keyword));

  return <section className="admin-audit-panel admin-error-log" id="admin-error-logs" style={{ marginTop: 18 }}>
    <div className="admin-audit-panel-heading">
      <div><h3>Nhật ký lỗi</h3><p>Các lỗi người dùng gặp phải: lỗi máy chủ, lỗi kết nối cơ sở dữ liệu và màn hình bị sập.</p></div>
      <span className="admin-audit-count">{loading ? 'Đang tải' : `${visibleLogs.length} lỗi`}</span>
    </div>
    <form className="admin-audit-filters" onSubmit={(event) => { event.preventDefault(); load(filters); }}>
      <label className="admin-audit-search">
        <span className="admin-icon-label"><SystemIcon name="search" />Tìm lỗi</span>
        <input
          type="search"
          placeholder="Người dùng, đường dẫn hoặc nội dung lỗi"
          value={filters.search}
          onChange={(event) => setFilters((current) => ({ ...current, search: event.target.value }))}
        />
      </label>
      <label>Từ ngày<input type="date" value={filters.from} onChange={(event) => setFilters((current) => ({ ...current, from: event.target.value }))} /></label>
      <label>Đến ngày<input type="date" value={filters.to} onChange={(event) => setFilters((current) => ({ ...current, to: event.target.value }))} /></label>
      <label>Nguồn
        <select value={filters.source} onChange={(event) => setFilters((current) => ({ ...current, source: event.target.value }))}>
          <option value="">Tất cả</option>
          <option value="server">Máy chủ</option>
          <option value="client">Giao diện</option>
        </select>
      </label>
      <div className="admin-audit-actions">
        <button className="primary" type="submit" disabled={loading}>Lọc lỗi</button>
        <button className="secondary-action" type="button" onClick={() => { setFilters(initialFilters); load(initialFilters); }} disabled={loading || !hasFilters}>Xóa bộ lọc</button>
      </div>
    </form>

    {error && <p className="message error" role="alert">{error}</p>}
    <div className="admin-audit-table-wrap">
      <table className="admin-audit-table">
        <thead><tr><th>Thời gian</th><th>Người dùng</th><th>Vị trí</th><th>Người dùng thấy</th><th>Chi tiết kỹ thuật</th></tr></thead>
        <tbody>
          {loading ? <tr><td colSpan="5">Đang tải nhật ký lỗi...</td></tr> : visibleLogs.map((log) => <tr key={log.id}>
            <td>{formatTimestamp(log.created_at)}</td>
            <td>{log.user_name || (log.user_id ? 'Tài khoản không còn tồn tại' : 'Khách / hệ thống')}<small>{[roleLabels[log.user_role] || log.user_role, log.user_email].filter(Boolean).join(' · ')}</small></td>
            <td>{log.source === 'client' ? 'Giao diện' : `${log.method} ${log.path}`}<small>{log.source === 'client' ? log.path : (log.status ? `HTTP ${log.status}` : 'Tiến trình máy chủ')}</small></td>
            <td>{log.message || '—'}</td>
            <td>{log.detail
              ? <details><summary>Xem chi tiết</summary><pre style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word', maxHeight: 240, overflow: 'auto', fontSize: 12 }}>{log.detail}</pre></details>
              : '—'}</td>
          </tr>)}
          {!loading && !visibleLogs.length && <tr><td colSpan="5">
            {!logs.length && !hasFilters ? 'Chưa ghi nhận lỗi nào.' : 'Không tìm thấy lỗi phù hợp với bộ lọc.'}
          </td></tr>}
        </tbody>
      </table>
    </div>
    <p className="admin-audit-note">Tối đa 200 lỗi gần nhất mỗi lần tra cứu. Chỉ quản trị viên xem được nhật ký này.</p>
  </section>;
}
