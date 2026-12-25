import React, { useEffect, useState } from 'react';
import AdminPage from './pages/AdminPage.jsx';
import AuthPage from './pages/AuthPage.jsx';
import AccountPage from './pages/AccountPage.jsx';
import StudentHomePage from './pages/StudentHomePage.jsx';
import StudentLeaderboardPage from './pages/StudentLeaderboardPage.jsx';
import StudentCompetencyPage from './pages/StudentCompetencyPage.jsx';
import AvatarCompanionPage from './pages/AvatarCompanionPage.jsx';
import ParentDashboardPage from './pages/ParentDashboardPage.jsx';
import MeteorGamePage from './pages/MeteorGamePage.jsx';
import TeacherPage from './pages/TeacherPage.jsx';
import Brand from './components/Brand.jsx';
import Header from './components/Header.jsx';
import AccessDenied from './components/AccessDenied.jsx';
import ErrorPage from './components/ErrorPage.jsx';
import StudentBackgroundMusic, { MUSIC_PATHS } from './components/StudentBackgroundMusic.jsx';
import AssignedWorkView from './features/assignments/AssignedWorkView.jsx';
import TeacherSubmissions from './features/assignments/TeacherSubmissions.jsx';
import { AssignmentStudio } from './features/assignments/AssignmentStudio.jsx';
import TeacherQuestionBank from './features/assignments/TeacherQuestionBank.jsx';
import TeacherClassManagement from './features/teacher/TeacherClassManagement.jsx';
import TeacherStudents from './features/teacher/TeacherStudents.jsx';
import TeacherOverview from './features/teacher/TeacherOverview.jsx';
import TeacherAnalytics from './features/teacher/TeacherAnalytics.jsx';
import LessonView from './features/lessons/LessonView.jsx';
import LessonStudio from './features/lessons/LessonStudio.jsx';
import { api, readSession, sessionKey } from './services/api.js';
import { go, logout } from './services/auth.js';
import './styles.css';
import './pages/AdminPage.css';

const APP_PATHS = new Set([
  '/', '/auth', '/auth/callback', '/learn', '/profile', '/history', '/competency', '/leaderboard',
  '/companion', '/meteor-game', '/teacher', '/parent', '/admin', '/admin/settings', '/admin/audit-logs'
]);

function normalizePath(pathname) {
  return pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
}

function AppRoutes() {
  const [path, setPath] = useState(normalizePath(window.location.pathname));
  const [online, setOnline] = useState(() => navigator.onLine !== false);
  useEffect(() => {
    const update = () => setPath(normalizePath(window.location.pathname));
    const goOnline = () => setOnline(true);
    const goOffline = () => setOnline(false);
    window.addEventListener('popstate', update);
    window.addEventListener('online', goOnline);
    window.addEventListener('offline', goOffline);
    return () => {
      window.removeEventListener('popstate', update);
      window.removeEventListener('online', goOnline);
      window.removeEventListener('offline', goOffline);
    };
  }, []);
  useEffect(() => {
    const adminStyles = import.meta.env.DEV
      ? ['/css/admin.css', '/css/admin-dashboard.css']
      : ['/public/css/admin.css', '/public/css/admin-dashboard.css'];
    const styles = path === '/' || path === '/auth' || path === '/auth/callback'
      ? ['/public/css/auth.css']
      : path === '/admin' || path === '/admin/settings' || path === '/admin/audit-logs'
        ? adminStyles
        : path === '/teacher'
          ? ['/public/css/teacher.css']
          : path === '/parent'
            ? ['/public/css/quiz-generator.css', '/public/css/parent.css']
            : path === '/profile' || path === '/history' || path === '/competency'
              ? ['/public/css/quiz-generator.css', '/public/css/account.css']
              : ['/public/css/quiz-generator.css'];
    document.querySelectorAll('link[data-page-style]').forEach((link) => link.remove());
    styles.forEach((href) => {
      const link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = href;
      link.dataset.pageStyle = 'true';
      document.head.appendChild(link);
    });
  }, [path]);
  const session = readSession();
  const isKnownPath = APP_PATHS.has(path);
  const isPublicPath = path === '/' || path === '/auth' || path === '/auth/callback';
  useEffect(() => {
    if (!session?.access_token && !isPublicPath && isKnownPath) go('/');
  }, [isPublicPath, isKnownPath, session?.access_token]);
  const homePath = session?.access_token ? roleHomePath(session.profile?.role) : '/';
  if (!online) return <ErrorPage status="offline" homePath={homePath} go={go} />;
  if (!isKnownPath) return <ErrorPage status={404} homePath={homePath} go={go} />;
  if (isPublicPath || !session?.access_token)   return <AuthPage api={api} go={go} sessionKey={sessionKey} />;
  const role = session.profile?.role;
  if (path === '/admin') {
    if (role !== 'admin') return <AccessDenied destination={homePath} go={go} />;
    return <AdminPage Brand={Brand} api={api} logout={logout} go={go} />;
  }
  if (path === '/admin/settings') {
    if (role !== 'admin') return <AccessDenied destination={homePath} go={go} />;
    return <AdminPage Brand={Brand} api={api} logout={logout} go={go} settingsView />;
  }
  if (path === '/admin/audit-logs') {
    if (role !== 'admin') return <AccessDenied destination={homePath} go={go} />;
    // Nhật ký nằm ngay trong trang Tổng quan; giữ đường dẫn cũ cho các liên kết đã lưu.
    return <AdminPage Brand={Brand} api={api} logout={logout} go={go} initialSection="admin-logs" />;
  }
  if (path === '/teacher') {
    if (!['teacher', 'admin'].includes(role)) return <AccessDenied destination={homePath} go={go} />;
    return <TeacherPage
      api={api}
      logout={logout}
      teacherName={session.profile?.full_name || 'Thầy cô'}
      AssignmentStudio={AssignmentStudio}
      TeacherClassManagement={TeacherClassManagement}
      TeacherStudents={TeacherStudents}
      TeacherOverview={TeacherOverview}
      TeacherAnalytics={TeacherAnalytics}
      TeacherQuestionBank={TeacherQuestionBank}
      TeacherSubmissions={TeacherSubmissions}
      LessonStudio={LessonStudio}
    />;
  }
  if (path === '/parent') {
    if (role !== 'parent') return <AccessDenied destination={homePath} go={go} />;
    return <ParentDashboardPage api={api} readSession={readSession} Header={Header} Brand={Brand} go={go} logout={logout} />;
  }
  if (path === '/profile') return <AccountPage api={api} readSession={readSession} sessionKey={sessionKey} Header={Header} Brand={Brand} go={go} logout={logout} />;
  if (path === '/history') {
    if (role !== 'student') return <AccessDenied destination={homePath} go={go} />;
    return <AccountPage history api={api} readSession={readSession} sessionKey={sessionKey} Header={Header} Brand={Brand} go={go} logout={logout} />;
  }
  if (path === '/competency') {
    if (role !== 'student') return <AccessDenied destination={homePath} go={go} />;
    return <StudentCompetencyPage api={api} readSession={readSession} Header={Header} Brand={Brand} go={go} logout={logout} />;
  }
  if (path === '/leaderboard') {
    if (role !== 'student') return <AccessDenied destination={homePath} go={go} />;
    return <StudentLeaderboardPage api={api} readSession={readSession} Header={Header} Brand={Brand} go={go} logout={logout} />;
  }
  if (path === '/companion') {
    if (role !== 'student') return <AccessDenied destination={homePath} go={go} />;
    return <AvatarCompanionPage api={api} readSession={readSession} Header={Header} Brand={Brand} go={go} logout={logout} />;
  }
  if (path === '/meteor-game') {
    if (role !== 'student') return <AccessDenied destination={homePath} go={go} />;
    return <MeteorGamePage api={api} Header={Header} Brand={Brand} readSession={readSession} go={go} logout={logout} />;
  }
  if (role !== 'student') return <AccessDenied destination={homePath} go={go} />;
  return <StudentHomePage api={api} readSession={readSession} Header={Header} Brand={Brand} LessonView={LessonView} AssignedWorkView={AssignedWorkView} go={go} logout={logout} />;
}

// Nhạc nền Giáng sinh chỉ phát cho học sinh đã đăng nhập, ở các trang trong MUSIC_PATHS.
function App() {
  const [path, setPath] = useState(normalizePath(window.location.pathname));
  useEffect(() => {
    const update = () => setPath(normalizePath(window.location.pathname));
    window.addEventListener('popstate', update);
    return () => window.removeEventListener('popstate', update);
  }, []);
  const session = readSession();
  const musicActive = Boolean(session?.access_token) && session.profile?.role === 'student' && MUSIC_PATHS.includes(path);
  return <>
    <AppRoutes />
    <StudentBackgroundMusic active={musicActive} />
  </>;
}

function roleHomePath(role) {
  if (role === 'admin') return '/admin';
  if (role === 'teacher') return '/teacher';
  if (role === 'parent') return '/parent';
  return '/learn';
}

export default App;
