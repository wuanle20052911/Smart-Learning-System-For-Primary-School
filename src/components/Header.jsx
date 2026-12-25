import React, { useEffect, useState } from 'react';
import { PROFILE_UPDATED_EVENT, refreshProfile, sessionKey } from '../services/api.js';
import SystemIcon from './SystemIcon.jsx';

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
  return <header className="topbar"><Brand href={session?.profile?.role === 'parent' ? '/parent' : '/learn'} go={go} /><div className="top-actions">{children}<div className="profile-menu-wrap" onClick={(event) => event.stopPropagation()}><button className="header-avatar" type="button" onClick={() => setMenuOpen((value) => !value)} aria-label="Mở menu tài khoản" aria-expanded={menuOpen}><img src={avatarUrl} alt="" /></button>{menuOpen && <div className="profile-dropdown"><a href="/profile" onClick={menuLink('/profile')}><SystemIcon name="user" className="ui-menu-icon" /><span>Thông tin cá nhân</span></a>{session?.profile?.role === 'student' && <><a href="/companion" onClick={menuLink('/companion')}><SystemIcon name="profile" className="ui-menu-icon" /><span>Bạn đồng hành</span></a><a href="/history" onClick={menuLink('/history')}><SystemIcon name="lesson" className="ui-menu-icon" /><span>Lịch sử làm bài</span></a><a href="/competency" onClick={menuLink('/competency')}><SystemIcon name="badge" className="ui-menu-icon" /><span>Hồ sơ năng lực</span></a></>}{session?.profile?.role === 'parent' && <a href="/parent" onClick={menuLink('/parent')}><SystemIcon name="family" className="ui-menu-icon" /><span>Theo dõi con</span></a>}<button type="button" onClick={logout}><SystemIcon name="undo" className="ui-menu-icon" /><span>Đăng xuất</span></button></div>}</div></div></header>;
}
