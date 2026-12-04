import React, { useEffect, useState } from 'react';
import './AdminOverview.css';

const logo = '/img/logo.png';
const students = '/img/students.png';
const school = '/img/school.png';
const robot = '/img/robot.png';

const PATHS = {
  home: 'M3 11l9-8 9 8M5 10v10h14V10', user: 'M12 12a4 4 0 100-8 4 4 0 000 8zM4 21c1-5 4-7 8-7s7 2 8 7',
  book: 'M12 6C9 4 6 4 3 5v14c3-1 6-1 9 1 3-2 6-2 9-1V5c-3-1-6-1-9 1v14', file: 'M5 3h14v18H5zM9 8h6M9 12h6M9 16h3',
  clock: 'M12 21a9 9 0 100-18 9 9 0 000 18zM12 7v5l3 2', chart: 'M4 4v16h16M7 15l4-5 3 3 5-6',
  gear: 'M12 15a3 3 0 100-6 3 3 0 000 6zM12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2',
  exit: 'M10 4H5v16h5M14 8l4 4-4 4M9 12h9', send: 'M3 11l18-8-8 18-2-8z', star: 'M12 3l3 6 6 1-4.5 4 1 6-5.5-3-5.5 3 1-6L3 10l6-1z'
};
const Icon = ({ name }) => <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={PATHS[name]} /></svg>;

const MENU = [['home', 'Tổng quan', '/admin'], ['user', 'Tài khoản', '/admin'], ['book', 'Lớp học', '/admin'], ['file', 'Môn học', '/admin'],
  ['clock', 'Nhật ký', '/admin/audit'], ['chart', 'Quan sát AI', '/admin'], ['gear', 'Cài đặt', '/admin/settings']];
const STATS = [['students', 'Tổng học sinh', 'user', 'purple'], ['classes', 'Tổng lớp học', 'book', 'yellow'], ['teachers', 'Giáo viên', 'user', 'green'], ['aiRequests', 'Yêu cầu AI', 'star', 'pink']];

export default function AdminOverview({ api, go, logout, stats = {}, adminName = 'Admin', avatar, onAsk }) {
  const [logs, setLogs] = useState([]);
  const [status, setStatus] = useState('Đang tải...');
  const [question, setQuestion] = useState('');

  useEffect(() => {
    api('/api/admin/audit-logs?limit=200')
      .then((result) => { setLogs(result.logs || []); setStatus('Chưa có hoạt động nào.'); })
      .catch((error) => setStatus(error.message || 'Không tải được nhật ký.'));
  }, []);

  const denied = logs.filter((log) => log.decision === 'denied').length;
  const percent = logs.length ? Math.round(((logs.length - denied) / logs.length) * 100) : 0;
  const ask = (event) => { event.preventDefault(); if (question.trim()) onAsk?.(question.trim()); };

  return <main className="ov">
    <aside className="ov-side">
      <div className="ov-brand"><img src={logo} alt="" /><div><b>MathJoy</b><small>Quản trị hệ thống</small></div></div>
      <nav>{MENU.map(([icon, label, path], i) => <button key={label} type="button" className={i === 0 ? 'active' : ''} onClick={() => go(path)}><Icon name={icon} />{label}</button>)}</nav>
      <div className="ov-art"><img className="ov-school" src={school} alt="" /><img className="ov-kids" src={students} alt="" /></div>
      <div className="ov-user">
        {avatar ? <img src={avatar} alt="" /> : <span className="ov-initial">{adminName[0]}</span>}
        <div><b>{adminName}</b><small>Quản trị viên</small></div>
        <button type="button" onClick={logout} aria-label="Đăng xuất" title="Đăng xuất"><Icon name="exit" /></button>
      </div>
    </aside>

    <section className="ov-main">
      <header><div><h1>Tổng quan</h1><h2>Chào mừng bạn quay lại! 👋</h2><p>Theo dõi hoạt động dạy và học của trường.</p></div>
        <time>{new Date().toLocaleDateString('vi-VN', { weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric' })}</time></header>

      <div className="ov-stats">{STATS.map(([key, label, icon, color]) => <article key={key} className={color}>
        <span><Icon name={icon} /></span><div><small>{label}</small><strong>{stats[key] ?? '—'}</strong></div></article>)}</div>

      <section className="ov-card">
        <h3>Trợ lý AI cho nhà trường</h3>
        <div className="ov-ai"><img src={robot} alt="" />
          <form onSubmit={ask}>
            <input value={question} onChange={(e) => setQuestion(e.target.value)} placeholder={onAsk ? 'Hỏi về học sinh, lớp học, báo cáo...' : 'Trợ lý AI chưa được kết nối'} disabled={!onAsk} aria-label="Câu hỏi" />
            <button type="submit" disabled={!onAsk} aria-label="Gửi"><Icon name="send" /></button>
          </form></div>
      </section>

      <div className="ov-grid">
        <section className="ov-card"><h3>Hoạt động gần đây</h3>
          <div className="ov-scroll"><table><thead><tr><th>Thời gian</th><th>Người dùng</th><th>Thao tác</th><th>Kết quả</th></tr></thead>
            <tbody>{logs.slice(0, 5).map((log) => <tr key={log.id}><td>{new Date(log.created_at).toLocaleString('vi-VN')}</td><td>{log.actor_name || log.actor_email}</td><td>{log.action}</td>
              <td className={log.decision === 'denied' ? 'bad' : 'good'}>{log.decision === 'denied' ? 'Bị từ chối' : 'Được phép'}</td></tr>)}
              {!logs.length && <tr><td colSpan="4">{status}</td></tr>}</tbody></table></div>
        </section>
        <section className="ov-card"><h3>Thống kê nhanh</h3>
          <div className="ov-donut" style={{ background: logs.length ? `conic-gradient(#3f7df0 ${percent}%, #f58aa0 0)` : '#e8eefa' }}><div><strong>{logs.length ? `${percent}%` : '—'}</strong><small>Được phép</small></div></div>
          <p className="ov-legend">{logs.length - denied} được phép · {denied} bị từ chối</p>
        </section>
      </div>
    </section>
  </main>;
}
