import React from 'react';
import AdminAuditLog from '../features/teacher/AdminAuditLog.jsx';
import AdminErrorLog from '../features/teacher/AdminErrorLog.jsx';
import AdminSidebar from '../features/admin/AdminSidebar.jsx';

// Dùng cùng khung với trang Tổng quan quản trị (sidebar .ov-side) để chuyển trang không bị đổi giao diện.
export default function AdminAuditLogPage({ api, logout, go }) {
  return <main className="ov-shell">
    <AdminSidebar active="logs" go={go} logout={logout} />
    <section className="ov-main">
      <AdminAuditLog api={api} />
      <AdminErrorLog api={api} />
    </section>
  </main>;
}
