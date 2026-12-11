import React from 'react';
import AdminAuditLog from '../features/teacher/AdminAuditLog.jsx';
import AdminErrorLog from '../features/teacher/AdminErrorLog.jsx';
import SystemIcon from '../components/SystemIcon.jsx';

export default function AdminAuditLogPage({ Brand, api, logout, go }) {
  return <main className="admin-dashboard admin-audit-dashboard">
    <aside className="admin-sidebar">
      <Brand href="/admin" go={go} />
      <div className="sidebar-school">CỔNG QUẢN LÝ NHÀ TRƯỜNG</div>
      <button className="sidebar-item" type="button" onClick={() => go('/admin')}>▦ <span>Tổng quan</span></button>
      <button className="sidebar-item" type="button" onClick={() => go('/admin')}><SystemIcon name="user" /><span>Tài khoản</span></button>
      <button className="sidebar-item" type="button" onClick={() => go('/admin')}><SystemIcon name="graduation-cap" /><span>Lớp học</span></button>
      <button className="sidebar-item" type="button" onClick={() => go('/admin')}><SystemIcon name="book" /><span>Môn học</span></button>
      <button className="sidebar-item active" type="button" aria-current="page"><SystemIcon name="clipboard" /><span>Nhật ký hoạt động</span></button>
      <button className="sidebar-item" type="button" onClick={() => go('/admin')}><SystemIcon name="chat-blue" /><span>Quan sát AI</span></button>
      <button className="sidebar-item" type="button" onClick={() => go('/admin/settings')}><SystemIcon name="settings" /><span>Cài đặt</span></button>
      <button className="sidebar-logout" type="button" onClick={logout}>↪ <span>Đăng xuất</span></button>
    </aside>
    <section className="admin-main admin-audit-main">
      <AdminAuditLog api={api} />
      <AdminErrorLog api={api} />
    </section>
  </main>;
}
