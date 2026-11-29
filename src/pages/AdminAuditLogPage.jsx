import React from 'react';
import AdminAuditLog from '../features/teacher/AdminAuditLog.jsx';

export default function AdminAuditLogPage({ Brand, api, logout, go }) {
  return <main className="admin-dashboard">
    <aside className="admin-sidebar">
      <Brand href="/admin" go={go} />
      <div className="sidebar-school">CỔNG QUẢN LÝ NHÀ TRƯỜNG</div>
      <button className="sidebar-item" type="button" onClick={() => go('/admin')}>▦ <span>Tổng quan</span></button>
      <button className="sidebar-item" type="button" onClick={() => go('/admin')}>♙ <span>Tài khoản</span></button>
      <button className="sidebar-item" type="button" onClick={() => go('/admin')}>▱ <span>Lớp học</span></button>
      <button className="sidebar-item" type="button" onClick={() => go('/admin')}>▤ <span>Môn học</span></button>
      <button className="sidebar-item active" type="button" aria-current="page">☷ <span>Nhật ký hoạt động</span></button>
      <button className="sidebar-item" type="button" onClick={() => go('/admin')}>✧ <span>Quan sát AI</span></button>
      <button className="sidebar-item" type="button" onClick={() => go('/admin/settings')}>⚙ <span>Cài đặt</span></button>
      <button className="sidebar-logout" type="button" onClick={logout}>↪ <span>Đăng xuất</span></button>
    </aside>
    <section className="admin-main admin-audit-main">
      <AdminAuditLog api={api} />
    </section>
  </main>;
}
