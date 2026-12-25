import React from 'react';
import SystemIcon from '../../components/SystemIcon.jsx';
import { readSession } from '../../services/api.js';

// Sidebar chung cho các trang quản trị (Tổng quan, Cài đặt) để chuyển trang không đổi giao diện.
// Các mục thuộc trang Tổng quan: đang ở Tổng quan thì cuộn tới, ở trang khác thì mở /admin#mục.
const SECTIONS = [
  { id: 'admin-overview', label: 'Tổng quan', icon: <span aria-hidden="true">⌂</span> },
  { id: 'admin-agent', label: 'Trợ lý dữ liệu AI', icon: <SystemIcon name="chat-blue" /> },
  { id: 'admin-accounts', label: 'Tài khoản', icon: <SystemIcon name="user" /> },
  { id: 'quick-management', label: 'Lớp học', icon: <SystemIcon name="graduation-cap" /> },
  { id: 'admin-subjects', label: 'Môn học', icon: <SystemIcon name="book" /> },
  { id: 'admin-avatar-shop', label: 'Avatar Shop', icon: <SystemIcon name="gift" /> },
  { id: 'admin-logs', label: 'Nhật ký', icon: <SystemIcon name="clipboard" /> },
  { id: 'admin-ai-usage', label: 'Quan sát AI', icon: <SystemIcon name="chat-blue" /> },
  { page: 'settings', path: '/admin/settings', label: 'Cài đặt', icon: <SystemIcon name="settings" /> }
];

export const scrollToAdminSection = (id, behavior = 'smooth') => document.getElementById(id)?.scrollIntoView({ behavior });

export default function AdminSidebar({ active = 'overview', go, logout }) {
  const profile = readSession()?.profile;
  const open = (item) => {
    if (item.path) return go(item.path);
    if (active === 'overview') return scrollToAdminSection(item.id);
    return go(item.id === 'admin-overview' ? '/admin' : `/admin#${item.id}`);
  };
  const isActive = (item) => (item.page ? item.page === active : active === 'overview' && item.id === 'admin-overview');

  return <aside className="ov-side">
    <div className="ov-brand"><img src="/img/logo.png" alt="" /><div><b>MathJoy</b><small>Quản trị hệ thống</small></div></div>
    <nav>
      {SECTIONS.map((item) => <button
        key={item.id || item.path}
        className={isActive(item) ? 'active' : undefined}
        aria-current={isActive(item) ? 'page' : undefined}
        type="button"
        onClick={() => open(item)}
      >{item.icon}{item.label}</button>)}
    </nav>
    <div className="ov-art"><img className="ov-school" src="/img/anh truong hoc 2.png" alt="" /><img className="ov-kids" src="/img/students.png" alt="" /></div>
    <div className="ov-user">
      <span className="ov-initial">{profile?.full_name?.trim()?.[0]?.toUpperCase() || 'A'}</span>
      <div><b>{profile?.full_name || 'Admin'}</b><small>Quản trị viên</small></div>
      <button type="button" onClick={logout} aria-label="Đăng xuất">↪</button>
    </div>
  </aside>;
}
