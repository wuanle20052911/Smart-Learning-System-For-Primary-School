import React, { useCallback, useEffect, useState } from 'react';
import SystemIcon from '../components/SystemIcon.jsx';
import TeacherIcon from '../components/TeacherIcon.jsx';
import MessageCenter from '../features/messages/MessageCenter.jsx';
import GameAssignmentStudio from '../features/games/GameAssignmentStudio.jsx';
import TeacherReportCard from '../features/teacher/TeacherReportCard.jsx';
import TeacherRewardsPanel from '../features/teacher/TeacherRewardsPanel.jsx';
import ChangePasswordForm from '../components/ChangePasswordForm.jsx';
import { readSession } from '../services/api.js';
import './TeacherPage.css';
import { friendlyErrorMessage } from '../services/errorMessages.js';

const navItems = [
  ['overview', 'teacher-home', 'Tổng quan'],
  ['classes', 'classroom', 'Lớp học'],
  ['students', 'profile', 'Học sinh'],
  ['lessons', 'lesson', 'Bài giảng'],
  ['assignments', 'assignment', 'Bài tập'],
  ['games', 'teacher-trophy', 'Bài tập trò chơi'],
  ['question-bank', 'teacher-search', 'Ngân hàng câu hỏi'],
  ['submissions', 'submission', 'Bài nộp & nhận xét'],
  ['report-cards', 'ranking', 'Phiếu điểm'],
  ['rewards', 'teacher-trophy', 'Điểm thưởng & Thành tích'],
  ['analytics', 'analytics', 'Phân tích học tập'],
  ['account', 'teacher-settings', 'Tài khoản']
];

const quickActions = [
  { view: 'lessons', icon: 'lesson', tone: 'mint', title: 'Tạo bài giảng', description: 'Soạn giáo án và nội dung bài học' },
  { view: 'classes', icon: 'class-list', tone: 'blue', title: 'Quản lý lớp học', description: 'Xem danh sách lớp và học sinh' },
  { view: 'assignments', icon: 'assignment', tone: 'purple', title: 'Giao bài tập', description: 'Tạo và giao bài tập cho lớp' },
  { view: 'submissions', icon: 'teacher-trophy', tone: 'gold', title: 'Chấm bài', description: 'Xem bài nộp và gửi nhận xét' }
];

const initials = (value) => (value || 'GV')
  .trim()
  .split(/\s+/)
  .slice(-2)
  .map((part) => part[0])
  .join('')
  .toUpperCase();

function formatShortDate(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit' });
}

export default function TeacherPage({
  api,
  logout,
  teacherName = 'Thầy cô',
  AssignmentStudio,
  TeacherClassManagement,
  TeacherStudents,
  TeacherOverview,
  TeacherAnalytics,
  TeacherSubmissions,
  LessonStudio,
  TeacherQuestionBank
}) {
  const [activeView, setActiveView] = useState('overview');
  const [message, setMessage] = useState('');
  const [classes, setClasses] = useState([]);
  const [analytics, setAnalytics] = useState(null);
  const [dashboardData, setDashboardData] = useState(null);
  const [overviewLoading, setOverviewLoading] = useState(true);
  const [overviewError, setOverviewError] = useState('');
  const [unreadMessages, setUnreadMessages] = useState(0);

  useEffect(() => {
    let active = true;
    const check = () => {
      if (document.hidden) return;
      api('/api/messages/unread')
        .then((data) => { if (active) setUnreadMessages(data.unread || 0); })
        .catch(() => {});
    };
    check();
    const timer = window.setInterval(check, 30000);
    return () => { active = false; window.clearInterval(timer); };
  }, [api]);

  const loadTeacherData = useCallback(async () => {
    setOverviewLoading(true);
    setOverviewError('');
    try {
      const [lessonData, classData, analyticsData, assignmentData, submissionData] = await Promise.all([
        api('/api/lessons/mine'),
        api('/api/catalog/classes'),
        api('/api/attempts/analytics'),
        api('/api/assignments/mine'),
        api('/api/submissions/teacher')
      ]);
      const assignments = assignmentData.assignments || [];
      const teacherClasses = classData.classes || [];
      const assignedClassIds = assignments
        .filter((assignment) => assignment.published && assignment.class_id)
        .map((assignment) => assignment.class_id);
      const previewClassIds = teacherClasses.slice(0, 4).map((classItem) => classItem.id);
      const rosterClassIds = [...new Set([...assignedClassIds, ...previewClassIds])];
      const rosters = await Promise.all(rosterClassIds.map(async (classId) => {
        const rosterData = await api(`/api/catalog/classes/${classId}/students`);
        return [classId, rosterData.students || []];
      }));

      setClasses(teacherClasses);
      setAnalytics(analyticsData);
      setDashboardData({
        analytics: analyticsData,
        assignments,
        submissions: submissionData.submissions || [],
        classRosters: Object.fromEntries(rosters),
        lessons: lessonData.lessons || []
      });
    } catch (error) {
      setOverviewError(friendlyErrorMessage(error, 'Không thể tải dữ liệu tổng quan.'));
      setMessage(`Không thể tải dữ liệu giáo viên: ${friendlyErrorMessage(error)}`);
    } finally {
      setOverviewLoading(false);
    }
  }, [api]);

  useEffect(() => { loadTeacherData(); }, [loadTeacherData]);

  const loadAnalytics = useCallback(() => api('/api/attempts/analytics')
    .then(setAnalytics)
    .catch((error) => setMessage(`Không thể tải phân tích: ${friendlyErrorMessage(error)}`)), [api]);

  const currentLabel = activeView === 'messages'
    ? 'Tin nhắn phụ huynh và học sinh'
    : navItems.find(([value]) => value === activeView)?.[2] || 'Tổng quan';
  const primaryAction = ['assignments', 'games'].includes(activeView)
    ? { label: '＋ Tạo bài tập', target: activeView }
    : { label: '＋ Tạo bài học', target: 'lessons' };
  const recentAttempts = analytics?.recentAttempts || [];
  const recentAssignments = (dashboardData?.assignments || [])
    .filter((assignment) => assignment.published && assignment.class_id)
    .sort((left, right) => new Date(right.updated_at || right.created_at) - new Date(left.updated_at || left.created_at))
    .slice(0, 3);

  return <main className="teacher-shell">
    <aside className="teacher-side">
      <a className="teacher-brand" href="/teacher" onClick={(event) => { event.preventDefault(); setActiveView('overview'); }}>
        <span className="teacher-brand-mark" aria-hidden="true">✦</span>
        <span><b>LearnSmart</b><small>TEACHER SPACE</small></span>
      </a>
      <nav className="teacher-nav" aria-label="Điều hướng giáo viên">
        {navItems.map(([value, icon, label]) => <button
          key={value}
          type="button"
          className={`teacher-nav-item${activeView === value ? ' active' : ''}`}
          onClick={() => setActiveView(value)}
          aria-current={activeView === value ? 'page' : undefined}
        >
          <span className="teacher-nav-icon"><TeacherIcon name={icon} /></span>
          <span className="teacher-nav-text">{label}</span>
        </button>)}
      </nav>
      <section className="teacher-side-art" aria-hidden="true">
        <img className="teacher-side-school" src="/img/anh truong hoc 2.png" alt="" />
        <img className="teacher-side-students" src="/img/students.png" alt="" />
      </section>
    </aside>

    <section className="teacher-workspace">
      <header className="teacher-topbar">
        <div className="teacher-topbar-heading">
          <span className="teacher-breadcrumb">LearnSmart <span aria-hidden="true">/</span> {currentLabel}</span>
          {activeView !== 'overview' && <h1>{currentLabel}</h1>}
        </div>
        <div className="teacher-topbar-actions">
          {!['overview', 'students', 'account'].includes(activeView) && <button className="teacher-create" type="button" onClick={() => setActiveView(primaryAction.target)}>{primaryAction.label}</button>}
          <button className="teacher-top-icon" type="button" onClick={() => setActiveView('messages')} aria-label="Tin nhắn phụ huynh và học sinh" title="Tin nhắn phụ huynh và học sinh">
            <TeacherIcon name="messages" />
            {unreadMessages > 0 && <b>{unreadMessages}</b>}
          </button>
          <div className="teacher-profile">
            <span className="teacher-profile-avatar" aria-hidden="true">{initials(teacherName)}</span>
            <span className="teacher-profile-copy"><b>{teacherName}</b><small>Giáo viên</small></span>
          </div>
          <button className="teacher-top-icon teacher-logout" type="button" onClick={logout} aria-label="Đăng xuất" title="Đăng xuất"><SystemIcon name="undo" /></button>
        </div>
      </header>

      <div className="teacher-content">
        {message && <div className="teacher-toast" role="status">{message}<button type="button" onClick={() => setMessage('')} aria-label="Đóng thông báo">×</button></div>}

        {activeView === 'overview' ? <>
          <section className="teacher-welcome">
            <div className="teacher-welcome-copy">
              <span className="teacher-welcome-kicker">{new Date().toLocaleDateString('vi-VN', { weekday: 'long', day: 'numeric', month: 'long' })}</span>
              <h1>Xin chào, {teacherName}! <span aria-hidden="true"></span></h1>
              <p className="ui-inline-row"><span>Chúc thầy cô một ngày dạy học thật vui và truyền cảm hứng!</span><SystemIcon name="star" className="ui-icon-sm" /></p>
            </div>
            <span className="teacher-welcome-sun" aria-hidden="true"><TeacherIcon name="sun" /></span>
            <span className="teacher-welcome-cloud teacher-welcome-cloud-one" aria-hidden="true" />
            <span className="teacher-welcome-cloud teacher-welcome-cloud-two" aria-hidden="true" />
          </section>

          <section className="teacher-shortcuts" aria-label="Thao tác nhanh">
            {quickActions.map((action) => <button
              key={action.view}
              type="button"
              className={`teacher-shortcut ${action.tone}`}
              onClick={() => setActiveView(action.view)}
            >
              <span className="teacher-shortcut-icon"><TeacherIcon name={action.icon} /></span>
              <span className="teacher-shortcut-copy"><b>{action.title}</b><small>{action.description}</small></span>
              <span className="teacher-shortcut-arrow" aria-hidden="true" />
            </button>)}
          </section>

          <section className="teacher-home-panels">
            <article className="teacher-home-panel">
              <div className="teacher-panel-heading"><div><span>LỚP ĐƯỢC PHÂN CÔNG</span><h2>Lớp học của tôi</h2></div><button type="button" onClick={() => setActiveView('classes')}>Xem tất cả <span aria-hidden="true">›</span></button></div>
              {classes.length ? <div className="teacher-home-class-list">
                {classes.slice(0, 4).map((classItem, index) => <button type="button" className="teacher-home-class" key={classItem.id} onClick={() => setActiveView('classes')}>
                  <span className={`teacher-class-mark tone-${index % 4}`}>{String(classItem.grade || classItem.name || 'L').slice(-2)}</span>
                  <span className="teacher-home-class-copy"><b>{classItem.name || 'Lớp học'}</b><small>{classItem.grade ? `Khối ${classItem.grade}` : 'Lớp đang phụ trách'}</small></span>
                  {dashboardData?.classRosters?.[classItem.id] && <span className="teacher-class-count">{dashboardData.classRosters[classItem.id].length} HS</span>}
                </button>)}
              </div> : <p className="teacher-home-empty">{overviewLoading ? 'Đang tải danh sách lớp...' : 'Chưa có lớp học được phân công.'}</p>}
            </article>

            <article className="teacher-home-panel">
              <div className="teacher-panel-heading"><div><span>ĐANG GIAO CHO HỌC SINH</span><h2>Bài tập gần đây</h2></div><button type="button" onClick={() => setActiveView('assignments')}>Tất cả bài tập <span aria-hidden="true">›</span></button></div>
              {recentAssignments.length ? <div className="teacher-home-assignment-list">
                {recentAssignments.map((assignment, index) => {
                  const className = classes.find((classItem) => classItem.id === assignment.class_id)?.name || 'Lớp học';
                  const roster = dashboardData?.classRosters?.[assignment.class_id] || [];
                  const submitted = new Set((dashboardData?.submissions || [])
                    .filter((submission) => submission.assignment_id === assignment.id)
                    .map((submission) => submission.student_id)).size;
                  return <div className="teacher-home-assignment" key={assignment.id}>
                    <span className={`teacher-assignment-mark tone-${index % 3}`}><TeacherIcon name={['in-progress', 'submission', 'completed'][index % 3]} /></span>
                    <span className="teacher-home-assignment-copy"><b>{assignment.title}</b><small>{className} · Hạn {formatShortDate(assignment.due_at || assignment.due_date) || 'chưa đặt'}</small></span>
                    {roster.length > 0 && <span className="teacher-assignment-progress">{submitted}/{roster.length}</span>}
                  </div>;
                })}
              </div> : <p className="teacher-home-empty">Chưa có bài tập nào được giao.</p>}
            </article>

            <article className="teacher-home-panel">
              <div className="teacher-panel-heading"><div><span>VỪA DIỄN RA</span><h2>Hoạt động học tập</h2></div><button type="button" onClick={() => setActiveView('analytics')}>Xem thêm <span aria-hidden="true">›</span></button></div>
              {recentAttempts.length ? <div className="teacher-home-activity-list">
                {recentAttempts.slice(0, 4).map((attempt, index) => <div className="teacher-home-activity" key={attempt.id || `${attempt.student_id}-${attempt.created_at}-${index}`}>
                  <span className={`teacher-activity-avatar tone-${index % 4}`} aria-hidden="true">{initials(attempt.student_name)}</span>
                  <span className="teacher-home-activity-copy"><b>{attempt.student_name || 'Học sinh'}</b><small>{attempt.title || 'Hoàn thành bài luyện tập'}</small></span>
                  <span className="teacher-activity-score">{attempt.score}/{attempt.total}</span>
                </div>)}
              </div> : <p className="teacher-home-empty">{overviewLoading ? 'Đang tải hoạt động...' : 'Chưa có lượt làm bài gần đây.'}</p>}
            </article>
          </section>

          <TeacherOverview
            data={dashboardData}
            loading={overviewLoading}
            error={overviewError}
            onRetry={loadTeacherData}
            onOpenAssignments={() => setActiveView('assignments')}
            onOpenStudents={() => setActiveView('students')}
          />
        </> : activeView === 'lessons' ? <LessonStudio api={api} onMessage={setMessage} onRefresh={loadTeacherData} />
          : activeView === 'assignments' ? <AssignmentStudio api={api} onMessage={setMessage} />
            : activeView === 'games' ? <GameAssignmentStudio api={api} onMessage={setMessage} />
              : activeView === 'question-bank' ? <TeacherQuestionBank api={api} onMessage={setMessage} />
                : activeView === 'classes' ? <TeacherClassManagement classes={classes} onMessage={setMessage} onRefresh={loadTeacherData} />
                  : activeView === 'students' ? <TeacherStudents api={api} classes={classes} onMessage={setMessage} />
                    : activeView === 'submissions' ? <TeacherSubmissions api={api} classes={classes} onMessage={setMessage} />
                      : activeView === 'report-cards' ? <TeacherReportCard api={api} classes={classes} onMessage={setMessage} />
                        : activeView === 'rewards' ? <TeacherRewardsPanel api={api} classes={classes} onMessage={setMessage} />
                          : activeView === 'messages' ? <section className="teacher-card teacher-messages"><div className="card-heading"><div><h3>Tin nhắn phụ huynh và học sinh</h3><small>Trao đổi với phụ huynh và học sinh trong các lớp bạn dạy</small></div></div><MessageCenter api={api} viewerRole="teacher" onUnreadChange={setUnreadMessages} /></section>
                          : activeView === 'analytics' ? <TeacherAnalytics api={api} analytics={analytics} onRetry={loadAnalytics} onMessage={setMessage} />
                          : activeView === 'account' ? <ChangePasswordForm api={api} user={readSession()?.user} className="teacher-card teacher-account" />
                            : <section className="teacher-placeholder teacher-card"><span><SystemIcon name="info" /></span><h2>{currentLabel}</h2><p>Khu vực này đang được chuẩn bị.</p><button className="teacher-create" type="button" onClick={() => setActiveView('overview')}>Về tổng quan</button></section>}
      </div>
    </section>
  </main>;
}
