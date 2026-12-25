import React, { useEffect, useState } from 'react';
import { PROFILE_UPDATED_EVENT, refreshProfile, sessionKey } from '../services/api.js';

function MenuBadgeIcon({ name }) {
  const icons = {
    user: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="12" cy="8" r="4" />
        <path d="M5 20a7 7 0 0 1 14 0" />
      </svg>
    ),
    companion: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="12" cy="12" r="8" />
        <path d="M9 10h.01M15 10h.01" strokeWidth="2.8" />
        <path d="M9.5 14.5c.8 1.1 1.7 1.5 2.5 1.5s1.7-.4 2.5-1.5" />
        <path d="M19 4l.6 1.4L21 6l-1.4.6L19 8l-.6-1.4L17 6l1.4-.6z" fill="currentColor" stroke="none" />
      </svg>
    ),
    history: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H12v18H6.5A2.5 2.5 0 0 1 4 18.5z" />
        <path d="M20 5.5A2.5 2.5 0 0 0 17.5 3H12v18h5.5a2.5 2.5 0 0 0 2.5-2.5z" />
      </svg>
    ),
    competency: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="12" cy="9" r="5.5" />
        <path d="M8.5 13.8 7 21l5-2.6L17 21l-1.5-7.2" />
        <path d="M12 6.8l.7 1.4 1.5.2-1.1 1.1.3 1.5-1.4-.7-1.4.7.3-1.5-1.1-1.1 1.5-.2z" fill="currentColor" stroke="none" />
      </svg>
    ),
    family: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="9" cy="8" r="3.5" />
        <path d="M3 19a6 6 0 0 1 12 0" />
        <circle cx="17" cy="9.5" r="2.5" />
        <path d="M15.5 19a4.5 4.5 0 0 1 5.5-4.3" />
      </svg>
    ),
    logout: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
        <polyline points="16 17 21 12 16 7" />
        <line x1="21" y1="12" x2="9" y2="12" />
      </svg>
    )
  };
  return <span className={`profile-menu-badge is-${name}`} aria-hidden="true">{icons[name]}</span>;
}

export default function Header({ title = 'MathJoy', children, Brand, readSession, go, logout }) {
  const [, setProfileVersion] = useState(0);
  // Lấy hồ sơ mới từ server khi mở trang và khi quay lại tab, để avatar đổi ở máy khác cũng hiện ở đây.
  useEffect(() => {
    const rerender = () => setProfileVersion((value) => value + 1);
    const onStorage = (event) => { if (event.key === sessionKey) rerender(); };
    const onVisible = () => { if (!document.hidden) refreshProfile(); };
    window.addEventListener(PROFILE_UPDATED_EVENT, rerender);
    window.addEventListener('storage', onStorage);
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('focus', onVisible);
    refreshProfile();
    return () => {
      window.removeEventListener(PROFILE_UPDATED_EVENT, rerender);
      window.removeEventListener('storage', onStorage);
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('focus', onVisible);
    };
  }, []);
  const session = readSession();
  const avatarUrl = session?.profile?.avatar_url || '/public/img/avt/0ccb37e913a1419dc0063d7251243783.jpg';
  const [menuOpen, setMenuOpen] = useState(false);
  useEffect(() => {
    if (!menuOpen) return undefined;
    const closeMenu = (event) => {
      if (!event.target.closest('.profile-menu-wrap')) setMenuOpen(false);
    };
    const closeOnEscape = (event) => {
      if (event.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('click', closeMenu);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('click', closeMenu);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [menuOpen]);
  const menuLink = (path) => (event) => {
    event.preventDefault();
    setMenuOpen(false);
    go(path);
  };
  return <header className="topbar"><Brand href={session?.profile?.role === 'parent' ? '/parent' : '/learn'} go={go} /><div className="top-actions">{children}<div className="profile-menu-wrap" onClick={(event) => event.stopPropagation()}><button className="header-avatar" type="button" onClick={() => setMenuOpen((value) => !value)} aria-label="Mở menu tài khoản" aria-expanded={menuOpen}><img src={avatarUrl} alt="" /></button>{menuOpen && <div className="profile-dropdown"><a href="/profile" onClick={menuLink('/profile')}><MenuBadgeIcon name="user" /><span>Thông tin cá nhân</span></a>{session?.profile?.role === 'student' && <><a href="/companion" onClick={menuLink('/companion')}><MenuBadgeIcon name="companion" /><span>Bạn đồng hành</span></a><a href="/history" onClick={menuLink('/history')}><MenuBadgeIcon name="history" /><span>Lịch sử làm bài</span></a><a href="/competency" onClick={menuLink('/competency')}><MenuBadgeIcon name="competency" /><span>Hồ sơ năng lực</span></a></>}{session?.profile?.role === 'parent' && <a href="/parent" onClick={menuLink('/parent')}><MenuBadgeIcon name="family" /><span>Theo dõi con</span></a>}<div className="profile-dropdown-divider" role="separator" /><button type="button" className="is-logout" onClick={logout}><MenuBadgeIcon name="logout" /><span>Đăng xuất</span></button></div>}</div></div></header>;
}
