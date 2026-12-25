import React, { useCallback, useEffect, useRef, useState } from 'react';
import LessonView from '../features/lessons/LessonView.jsx';
import StudentLessonCatalog from '../features/lessons/StudentLessonCatalog.jsx';
import AIStudyChat from '../features/assignments/AIStudyChat.jsx';
import MessagePopup from '../features/messages/MessagePopup.jsx';
import AvatarRoomCard from '../features/avatar/AvatarRoomCard.jsx';
import ParentIcon from '../components/ParentIcons.jsx';
import SystemIcon from '../components/SystemIcon.jsx';
import { GAME_BY_ID } from '../features/games/gameCatalog.js';
import { deduplicateLessonsBySourceNumber, getLessonChapterName, getLessonDisplayTitle, getLessonSourceCode } from '../services/learningMaterials.js';
import fireGif from '../assets/Fire.gif';
import winterScene from '../assets/mathjoy-winter.gif';
import statsPanel from '../assets/Snowy Candy Game UI Panel.png';
import pointsIcon from '../assets/Glossy Golden Star with Sparkles.png';
import lessonsIcon from '../assets/Glossy Golden Trophy with Sparkles.png';
import studyTimeIcon from '../assets/Glossy Cartoon Stopwatch Icon.png';
import leaderboardEmblem from '../assets/leaderboard/Glossy Golden Trophy Achievement Emblem.png';
import leaderboardFirstPlace from '../assets/leaderboard/Glossy Golden First Place Trophy Badge.png';
import leaderboardSecondPlace from '../assets/leaderboard/Glossy Second Place Trophy Badge.png';
import leaderboardThirdPlace from '../assets/leaderboard/Glossy Bronze Top 3 Trophy Badge.png';

function getLocalDateKey(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function getDailyStudyTime(storageKey) {
  const savedTime = JSON.parse(localStorage.getItem(storageKey) || 'null');
  const today = getLocalDateKey(new Date());
  return savedTime?.date === today && Number.isFinite(savedTime.seconds) && savedTime.seconds >= 0
    ? savedTime
    : { date: today, seconds: 0 };
}

function getStreakCount(streakKey) {
  const savedStreak = JSON.parse(localStorage.getItem(streakKey) || 'null');
  const count = Number(savedStreak?.count);
  if (!Number.isInteger(count) || count < 1) return 0;

  const today = new Date();
  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);
  const lastStudyDate = savedStreak?.lastStudyDate;
  return lastStudyDate === getLocalDateKey(today) || lastStudyDate === getLocalDateKey(yesterday) ? count : 0;
}

function getRecentLessons(storageKey) {
  const recentLessons = JSON.parse(localStorage.getItem(storageKey) || '[]');
  return Array.isArray(recentLessons)
    ? recentLessons.filter((item) => item && typeof item.id === 'string' && Number.isFinite(item.studiedAt))
    : [];
}

function groupLessonsByChapter(lessons) {
  const chapters = new Map();
  lessons.forEach((lesson) => {
    const sourceCode = getLessonSourceCode(lesson);
    const name = getLessonChapterName(lesson);
    const id = sourceCode ? `source-chapter-${lesson.subject || ''}-${sourceCode.chapterNumber}` : lesson.topic_id || `${lesson.subject || ''}:${lesson.grade || ''}:${name}`;
    if (!chapters.has(id)) chapters.set(id, { id, name, subject: lesson.subject, lessons: [] });
    chapters.get(id).lessons.push(lesson);
  });
  return Array.from(chapters.values())
    .map((chapter) => ({
      ...chapter,
      lessons: deduplicateLessonsBySourceNumber(chapter.lessons).sort((left, right) => {
        const leftCode = getLessonSourceCode(left)?.lessonNumber;
        const rightCode = getLessonSourceCode(right)?.lessonNumber;
        if (leftCode !== undefined && rightCode !== undefined && leftCode !== rightCode) return leftCode - rightCode;
        return getLessonDisplayTitle(left).localeCompare(getLessonDisplayTitle(right), undefined, { numeric: true, sensitivity: 'base' });
      })
    }))
    .sort((left, right) => left.name.localeCompare(right.name, undefined, { numeric: true, sensitivity: 'base' }));
}

const Cane = ({ position }) => <span className={`christmas-candy-cane cane-${position}`} aria-hidden="true" />;
// Tất treo ở góc khung
const Stocking = ({ className = '' }) => <span className={`christmas-stocking ${className}`} aria-hidden="true" />;

export default function StudentHomePage({ api, readSession, Header, Brand, LessonView: LessonViewComponent = LessonView, AssignedWorkView, go, logout, onAskAI }) {
  const session = readSession();
  const studentId = session?.user?.id || session?.profile?.id;
  const streakKey = `mathjoy-study-streak-${session?.profile?.id || session?.user?.id || session?.profile?.email || 'student'}`;
  const studyTimeKey = `mathjoy-daily-study-time-${session?.profile?.id || session?.user?.id || session?.profile?.email || 'student'}`;
  const recentLessonsKey = `mathjoy-recent-lessons-${studentId || session?.profile?.email || 'student'}`;
  const dailyStudyGoalSeconds = 15 * 60;
  const [lessons, setLessons] = useState([]);
  const [assignments, setAssignments] = useState([]);
  const [selectedChapterId, setSelectedChapterId] = useState('');
  const [selectedLesson, setSelectedLesson] = useState(null);
  const [selectedAssignment, setSelectedAssignment] = useState(null);
  const [loadingChapters, setLoadingChapters] = useState(true);
  const [error, setError] = useState('');
  const [studyPlan, setStudyPlan] = useState(null);
  const [studyPlanMessage, setStudyPlanMessage] = useState('');
  const [studyPlanLoading, setStudyPlanLoading] = useState(false);
  const [studyPlanError, setStudyPlanError] = useState('');
  const [streak, setStreak] = useState(() => getStreakCount(streakKey));
  const [dailyStudyTime, setDailyStudyTime] = useState(() => getDailyStudyTime(studyTimeKey));
  const [progress, setProgress] = useState(() => JSON.parse(localStorage.getItem('mathjoy-progress') || '{"xp":0,"lessons":0,"answered":0}'));
  const [completedLessons, setCompletedLessons] = useState(() => JSON.parse(localStorage.getItem('mathjoy-completed-lessons') || '[]'));
  const [recentLessons, setRecentLessons] = useState(() => getRecentLessons(recentLessonsKey));
  const [catalogView, setCatalogView] = useState('chapter');
  const [lessonFilter, setLessonFilter] = useState('all');
  const [leaderboardLoading, setLeaderboardLoading] = useState(true);
  const [leaderboardError, setLeaderboardError] = useState('');
  const [leaderboardPosition, setLeaderboardPosition] = useState(null);
  const [leaderboardRefresh, setLeaderboardRefresh] = useState(0);
  const [messagesOpen, setMessagesOpen] = useState(false);
  const [unreadMessages, setUnreadMessages] = useState(0);
  const chatButtonRef = useRef(null);
  const closeMessages = useCallback(() => setMessagesOpen(false), []);
  const leaderboardIcon = leaderboardPosition === 1
    ? leaderboardFirstPlace
    : leaderboardPosition === 2
      ? leaderboardSecondPlace
      : leaderboardPosition === 3
        ? leaderboardThirdPlace
        : leaderboardEmblem;

  useEffect(() => {
    let active = true;
    const checkUnread = () => {
      if (document.hidden) return;
      api('/api/messages/unread')
        .then((data) => { if (active) setUnreadMessages(data.unread || 0); })
        .catch((error) => { if (active) console.error('Could not load unread teacher messages:', error); });
    };
    checkUnread();
    const timer = window.setInterval(checkUnread, 30000);
    return () => { active = false; window.clearInterval(timer); };
  }, [api]);

  useEffect(() => {
    const previousScene = document.body.style.getPropertyValue('--mathjoy-winter-scene');
    document.body.classList.add('mathjoy-winter-scene');
    document.body.style.setProperty('--mathjoy-winter-scene', `url("${winterScene}")`);
    return () => {
      document.body.classList.remove('mathjoy-winter-scene');
      if (previousScene) document.body.style.setProperty('--mathjoy-winter-scene', previousScene);
      else document.body.style.removeProperty('--mathjoy-winter-scene');
    };
  }, []);

  useEffect(() => {
    Promise.all([api('/api/lessons/published'), api('/api/assignments/published'), api('/api/submissions/mine')])
      .then(([lessonData, assignmentData, submissionData]) => {
        const submissions = submissionData.submissions || [];
        setLessons(lessonData.lessons || []);
        setAssignments((assignmentData.assignments || []).map((item) => ({
          ...item,
          submission: submissions.find((submission) => submission.assignment_id === item.id) || null
        })));
      })
      .catch((loadError) => setError(loadError.message))
      .finally(() => setLoadingChapters(false));
  }, []);

  useEffect(() => {
    let active = true;
    setLeaderboardLoading(true);
    api('/api/leaderboard/class')
      .then(({ leaderboard: entries = [] }) => {
        if (!active) return;
        setLeaderboardError('');
        const currentStudent = entries.find((entry) => entry.student_id === studentId);
        setLeaderboardPosition(currentStudent ? Number(currentStudent.rank_position) : null);
        if (currentStudent) {
          const totalPoints = Number(currentStudent.points);
          const totalLessons = Number(currentStudent.completed_lessons);
          setProgress((current) => {
            const updatedProgress = { ...current, xp: totalPoints, lessons: totalLessons };
            localStorage.setItem('mathjoy-progress', JSON.stringify(updatedProgress));
            return updatedProgress;
          });
        }
      })
      .catch((loadError) => {
        if (active) {
          setLeaderboardError(loadError.message || 'Không thể tải bảng xếp hạng lớp.');
          setLeaderboardPosition(null);
        }
      })
      .finally(() => {
        if (active) setLeaderboardLoading(false);
      });
    return () => { active = false; };
  }, [api, leaderboardRefresh, studentId]);

  useEffect(() => {
    if (!selectedLesson && !selectedAssignment) return undefined;

    let lastVisibleAt = document.visibilityState === 'visible' ? Date.now() : null;
    const recordElapsedTime = () => {
      if (lastVisibleAt === null) return;
      const now = Date.now();
      const elapsedSeconds = Math.floor((now - lastVisibleAt) / 1000);
      lastVisibleAt += elapsedSeconds * 1000;
      if (elapsedSeconds <= 0) return;

      setDailyStudyTime((current) => {
        const today = getLocalDateKey(new Date());
        const seconds = (current.date === today ? current.seconds : 0) + elapsedSeconds;
        const updatedTime = { date: today, seconds };
        localStorage.setItem(studyTimeKey, JSON.stringify(updatedTime));
        return updatedTime;
      });
    };
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        lastVisibleAt = Date.now();
      } else {
        recordElapsedTime();
        lastVisibleAt = null;
      }
    };
    const intervalId = window.setInterval(recordElapsedTime, 15000);
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      recordElapsedTime();
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [selectedLesson, selectedAssignment, studyTimeKey]);

  const openAssignment = async (item) => {
    try {
      const data = await api(`/api/assignments/${item.id}`);
      setSelectedAssignment({ ...data.assignment, submission: item.submission || null, isAssignment: true });
    } catch (openError) {
      setError(openError.message);
    }
  };

  const openRecommendedLesson = (lessonId) => {
    const lesson = lessons.find((item) => item.id === lessonId);
    if (lesson) openLesson(lesson);
    else setError('Không tìm thấy bài học được đề xuất.');
  };

  const loadStudyPlan = async () => {
    setStudyPlanLoading(true);
    setStudyPlanError('');
    try {
      const data = await api('/api/attempts/study-plan', {
        method: 'POST',
        body: JSON.stringify({
          intent: 'recommendation',
          completedLessonIds: completedLessons
        })
      });
      if (!data.plan) throw new Error('Không thể tải kế hoạch học tập lúc này.');
      setStudyPlan(data.plan);
      setStudyPlanMessage(data.assistantMessage || '');
    } catch (loadError) {
      setStudyPlanError(loadError.message || 'Không thể tải kế hoạch học tập lúc này.');
    } finally {
      setStudyPlanLoading(false);
    }
  };

  const openLesson = (lesson) => {
    const studiedAt = Date.now();
    const nextRecentLessons = [
      { id: lesson.id, studiedAt },
      ...recentLessons.filter((item) => item.id !== lesson.id)
    ].slice(0, 50);
    setRecentLessons(nextRecentLessons);
    localStorage.setItem(recentLessonsKey, JSON.stringify(nextRecentLessons));
    setSelectedLesson({ ...lesson, title: getLessonDisplayTitle(lesson) });
  };

  const chapters = groupLessonsByChapter(lessons);
  const selectedChapter = chapters.find((chapter) => chapter.id === selectedChapterId);
  const todayStudySeconds = dailyStudyTime.date === getLocalDateKey(new Date()) ? dailyStudyTime.seconds : 0;
  const studyProgress = Math.min(100, (todayStudySeconds / dailyStudyGoalSeconds) * 100);
  const studiedMinutes = Math.floor(todayStudySeconds / 60);
  const recordStudyActivity = () => {
    const today = new Date();
    const todayKey = getLocalDateKey(today);
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);
    const savedStreak = JSON.parse(localStorage.getItem(streakKey) || 'null');
    const previousCount = Number(savedStreak?.count);
    const count = savedStreak?.lastStudyDate === todayKey
      ? (Number.isInteger(previousCount) && previousCount > 0 ? previousCount : 1)
      : savedStreak?.lastStudyDate === getLocalDateKey(yesterday) && Number.isInteger(previousCount) && previousCount > 0
        ? previousCount + 1
        : 1;
    localStorage.setItem(streakKey, JSON.stringify({ count, lastStudyDate: todayKey }));
    setStreak(count);
  };

  const completeLesson = async (lessonId) => {
    const alreadyCompleted = completedLessons.includes(lessonId);
    try {
      const { completion } = await api('/api/leaderboard/complete-lesson', {
        method: 'POST',
        body: JSON.stringify({ lessonId })
      });
      const totalPoints = Number(completion?.total_points);
      const totalLessons = Number(completion?.total_lessons);
      if (!Number.isSafeInteger(totalPoints) || totalPoints < 0 || !Number.isSafeInteger(totalLessons) || totalLessons < 0) {
        throw new Error('Máy chủ trả về tổng điểm hoặc số bài học không hợp lệ.');
      }

      recordStudyActivity();
      if (!alreadyCompleted) {
        const nextCompleted = [...completedLessons, lessonId];
        setCompletedLessons(nextCompleted);
        localStorage.setItem('mathjoy-completed-lessons', JSON.stringify(nextCompleted));
      }
      setProgress((current) => {
        const updatedProgress = {
          ...current,
          lessons: totalLessons,
          xp: totalPoints
        };
        localStorage.setItem('mathjoy-progress', JSON.stringify(updatedProgress));
        return updatedProgress;
      });
      setLeaderboardError('');
      setLeaderboardRefresh((current) => current + 1);
      setSelectedLesson(null);
    } catch (completionError) {
      setLeaderboardError(completionError.message || 'Không thể ghi nhận điểm hoàn thành bài học.');
    }
  };

  const [railOpen, setRailOpen] = useState(true);
  const [activeDrawer, setActiveDrawer] = useState('');

  const toggleDrawer = (drawerKey) => {
    setMessagesOpen(false);
    setActiveDrawer((current) => {
      const next = current === drawerKey ? '' : drawerKey;
      if (next === 'plan' && !studyPlan && !studyPlanLoading) loadStudyPlan();
      return next;
    });
  };

  useEffect(() => {
    if (!activeDrawer) return undefined;
    const onKeyDown = (event) => {
      if (event.key === 'Escape') setActiveDrawer('');
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeDrawer]);

  const pendingAssignmentCount = assignments.filter((item) => {
    if (item.submission) return false;
    return !(item.due_at && new Date(item.due_at).getTime() <= Date.now());
  }).length;

  return <>
    <Header Brand={Brand} readSession={readSession} go={go} logout={logout}>
      <span className="nav-chip streak-chip" aria-label={`Chuỗi học liên tục: ${streak} ngày`}>
        <span className="streak-chip-bulb"><img src={fireGif} alt="" /></span>
        <span className="streak-chip-value">{streak} ngày</span>
      </span>
      <a
        className="nav-chip leaderboard-chip"
        href="/leaderboard"
        onClick={(event) => { event.preventDefault(); go('/leaderboard'); }}
        aria-label={leaderboardPosition ? `Bảng xếp hạng em chăm, hạng ${leaderboardPosition}` : 'Mở bảng xếp hạng em chăm'}
        title={leaderboardError || 'Mở bảng xếp hạng em chăm'}
      >
        <img className={`leaderboard-chip-icon ${leaderboardPosition >= 1 && leaderboardPosition <= 3 ? 'is-rank-badge' : 'is-default-emblem'}`} src={leaderboardIcon} alt="" />
      </a>
      {session?.profile?.role === 'teacher' && <a className="nav-chip" href="/teacher" onClick={(event) => { event.preventDefault(); go('/teacher'); }}>Bảng giáo viên</a>}
    </Header>
    {messagesOpen && <MessagePopup
      api={api}
      viewerRole="student"
      title="Trò chuyện với thầy cô"
      subtitle="Nhắn tin riêng với giáo viên các lớp em đang học"
      onClose={closeMessages}
      onUnreadChange={setUnreadMessages}
      returnFocusRef={chatButtonRef}
    />}
    <aside className={`student-left-dock${railOpen ? ' is-open' : ' is-collapsed'}`} aria-label="Thanh truy cập nhanh">
      <nav className="student-left-rail" aria-hidden={!railOpen}>
        <button
          type="button"
          className={`student-rail-item${activeDrawer === 'homework' ? ' is-active' : ''}`}
          tabIndex={railOpen ? 0 : -1}
          onClick={() => toggleDrawer('homework')}
          aria-expanded={activeDrawer === 'homework'}
          title="Bài tập về nhà"
        >
          <span className="student-rail-icon">
            <SystemIcon name="library" className="ui-icon-md" />
            {pendingAssignmentCount > 0 && <b className="student-rail-badge">{pendingAssignmentCount > 9 ? '9+' : pendingAssignmentCount}</b>}
          </span>
          <span className="student-rail-label">Bài tập</span>
        </button>
        <button
          type="button"
          className={`student-rail-item${activeDrawer === 'plan' ? ' is-active' : ''}`}
          tabIndex={railOpen ? 0 : -1}
          onClick={() => toggleDrawer('plan')}
          aria-expanded={activeDrawer === 'plan'}
          title="Kế hoạch học tập & Mục tiêu hôm nay"
        >
          <span className="student-rail-icon"><SystemIcon name="schedule" className="ui-icon-md" /></span>
          <span className="student-rail-label">Kế hoạch</span>
        </button>
        <button
          type="button"
          className="student-rail-item"
          tabIndex={railOpen ? 0 : -1}
          onClick={() => go('/competency')}
          title="Hồ sơ năng lực"
        >
          <span className="student-rail-icon"><SystemIcon name="completed" className="ui-icon-md" /></span>
          <span className="student-rail-label">Hồ sơ</span>
        </button>
        <button
          type="button"
          className="student-rail-item"
          tabIndex={railOpen ? 0 : -1}
          onClick={() => go('/companion')}
          title="Phòng Bạn Đồng Hành"
        >
          <span className="student-rail-icon"><SystemIcon name="star" className="ui-icon-md" /></span>
          <span className="student-rail-label">Bạn nhỏ</span>
        </button>
        <span className="student-rail-divider" aria-hidden="true" />
        <button
          ref={chatButtonRef}
          type="button"
          className={`student-rail-item${messagesOpen ? ' is-active' : ''}`}
          tabIndex={railOpen ? 0 : -1}
          onClick={() => {
            setActiveDrawer('');
            setMessagesOpen((value) => !value);
          }}
          aria-expanded={messagesOpen}
          title="Nhắn tin với thầy cô"
        >
          <span className="student-rail-icon">
            <ParentIcon name="chat" size={22} />
            {unreadMessages > 0 && <b className="student-rail-badge">{unreadMessages > 9 ? '9+' : unreadMessages}</b>}
          </span>
          <span className="student-rail-label">Nhắn tin</span>
        </button>
      </nav>
      <button
        type="button"
        className="student-rail-toggle"
        onClick={() => {
          setRailOpen((open) => {
            if (open) setActiveDrawer('');
            return !open;
          });
        }}
        aria-expanded={railOpen}
        aria-label={railOpen ? 'Thu gọn thanh bên trái' : 'Mở thanh bên trái'}
        title={railOpen ? 'Thu gọn' : 'Mở thanh truy cập nhanh'}
      >
        <span aria-hidden="true">{railOpen ? '‹' : '›'}</span>
      </button>
    </aside>
    {activeDrawer && <div className="student-drawer-backdrop" onClick={() => setActiveDrawer('')}>
      <div className="student-drawer-panel" role="dialog" aria-modal="true" aria-label={activeDrawer === 'homework' ? 'Bài tập cần làm' : 'Kế hoạch học tập'} onClick={(event) => event.stopPropagation()}>
        <button type="button" className="student-drawer-close" onClick={() => setActiveDrawer('')} aria-label="Đóng">×</button>
        {activeDrawer === 'homework' ? (
          <section className="assigned-work-card christmas-frame"><Cane position="tr" /><div className="assigned-work-heading"><div><SystemIcon name="library" className="ui-icon-lg" /><h2>Bài tập cần làm</h2></div><b>{assignments.length}</b></div><p className="assigned-work-subtitle">Bài tập cô giao cho em</p>{assignments.length ? <div className="assigned-work-list">{assignments.map((item) => {
            const isClosed = item.due_at && new Date(item.due_at).getTime() <= Date.now();
            const canReview = Boolean(item.submission);
            return <button className={`assigned-work-item ${item.submission ? 'is-done' : ''} ${isClosed && !canReview ? 'is-closed' : ''}`} key={item.id} onClick={() => { setActiveDrawer(''); openAssignment(item); }} disabled={isClosed && !canReview}>
              <span className="assigned-work-icon"><SystemIcon name={item.submission ? 'completed' : isClosed ? 'unlock' : item.game_type ? 'video-lesson' : 'assignment'} className="ui-icon-md" /></span>
              <span className="assigned-work-content"><strong>{item.title}</strong><small>{item.submission ? `Đã làm · ${item.submission.score}/100${item.submission.feedback?.length ? ' · Cô đã nhận xét' : ''} · Bấm để xem lại` : isClosed ? 'Đã hết hạn nộp' : item.game_type ? `Trò chơi: ${GAME_BY_ID[item.game_type]?.name || 'Bài tập trò chơi'} · ${item.question_count || 0} mục` : `${item.question_count || 0} câu · ${item.difficulty === 'hard' ? 'Khó' : item.difficulty === 'medium' ? 'Vừa' : 'Dễ'}`}{item.due_at ? ` · Hạn: ${new Date(item.due_at).toLocaleString('vi-VN')}` : ''}</small></span>
              <span className="assigned-work-arrow">{isClosed && !canReview ? 'Đã đóng' : '›'}</span>
            </button>;
          })}</div> : <div className="assigned-work-empty ui-inline-row"><SystemIcon name="completed" className="ui-icon-sm" /><span>Hiện chưa có bài tập cô giao.</span></div>}<Stocking className="stocking-bl" /></section>
        ) : (
          <section className="study-plan-card christmas-frame" aria-labelledby="study-plan-title">
            <div className="study-plan-heading"><SystemIcon name="schedule" className="ui-icon-lg" /><h2 id="study-plan-title">Kế hoạch học tập</h2></div>
            {studyPlan ? <>
              <h3>{studyPlan.title}</h3>
              <p>{studyPlanMessage || studyPlan.reason}</p>
              <small>Thời gian gợi ý: {studyPlan.studyMinutes} phút</small>
              {studyPlan.lesson && <button className="study-plan-action ui-inline-btn" type="button" onClick={() => { setActiveDrawer(''); openRecommendedLesson(studyPlan.lesson.id); }}><SystemIcon name="lesson" className="ui-icon-sm" /><span>Mở bài học</span></button>}
              {studyPlan.assignment && <button className="study-plan-action ui-inline-btn" type="button" onClick={() => {
                const assignment = assignments.find((item) => item.id === studyPlan.assignment.id);
                if (assignment) { setActiveDrawer(''); openAssignment(assignment); }
                else setStudyPlanError('Không tìm thấy bài tập được đề xuất.');
              }}><SystemIcon name="assignment" className="ui-icon-sm" /><span>Mở bài tập</span></button>}
            </> : <p>Xem gợi ý bài học phù hợp với tiến độ và bài tập của con.</p>}
            {studyPlanError && <p className="study-plan-error" role="alert">{studyPlanError}</p>}
            <button className="study-plan-button" type="button" onClick={loadStudyPlan} disabled={studyPlanLoading}>
              {studyPlanLoading ? 'Đang tạo kế hoạch...' : studyPlan ? 'Cập nhật kế hoạch' : 'Xem kế hoạch học'}
            </button>
          </section>
        )}
      </div>
    </div>}
    <main className={`home ${selectedLesson ? 'lesson-focus-mode' : ''}`}>
      <section className="stats">
        <div className="stat stat-score" style={{ backgroundImage: `url("${statsPanel}")` }}><img className="stat-icon" src={pointsIcon} alt="" /><div className="stat-content"><strong>{progress.xp}</strong><span>Tổng điểm học tập</span></div></div>
        <div className="stat stat-lessons" style={{ backgroundImage: `url("${statsPanel}")` }}><img className="stat-icon" src={lessonsIcon} alt="" /><div className="stat-content"><strong>{progress.lessons}</strong><span>Bài đã hoàn thành</span></div></div>
        <div className="stat daily-time-stat" style={{ backgroundImage: `url("${statsPanel}")` }}><img className="stat-icon" src={studyTimeIcon} alt="" /><div className="daily-time-stat-content"><strong>{Math.min(15, studiedMinutes)}/15 phút</strong><span>Thời gian học hôm nay</span><div className="daily-time-progress" role="progressbar" aria-label="Thời gian học hôm nay" aria-valuemin="0" aria-valuemax={dailyStudyGoalSeconds} aria-valuenow={Math.min(dailyStudyGoalSeconds, todayStudySeconds)}><span style={{ width: `${studyProgress}%` }} /></div></div></div>
      </section>
      <div className="home-grid">
        <section id="student-lessons-panel" className="home-panel christmas-frame">
          <Cane position="tl" />
          <Cane position="tr" />
          {selectedAssignment ? <AssignedWorkView assignment={selectedAssignment} onBack={() => setSelectedAssignment(null)} onStudyActivity={recordStudyActivity} api={api} /> : selectedLesson ? <LessonViewComponent api={api} AssignedWorkView={AssignedWorkView} lesson={selectedLesson} onBack={() => setSelectedLesson(null)} onComplete={() => completeLesson(selectedLesson.id)} onStudyActivity={recordStudyActivity} /> : <>
              <StudentLessonCatalog
                chapters={chapters}
                selectedChapter={selectedChapter}
                loading={loadingChapters}
                error={error}
                completedLessons={completedLessons}
                recentLessons={recentLessons}
                lessonFilter={lessonFilter}
                catalogView={catalogView}
                onLessonFilterChange={setLessonFilter}
                onCatalogViewChange={(view) => {
                  setSelectedChapterId('');
                  setCatalogView(view);
                }}
                onSelectChapter={setSelectedChapterId}
                onSelectLesson={openLesson}
                onBackToChapters={() => setSelectedChapterId('')}
              />
              </>}
        </section>
        <aside>
          <AvatarRoomCard
            api={api}
            studentId={studentId}
            profileGender={session?.profile?.gender}
            points={progress.xp}
            isStudying={Boolean(selectedLesson || selectedAssignment)}
            onOpenRoom={() => go('/companion')}
          />
        </aside>
      </div>
    </main>
    <AIStudyChat
      api={api}
      onOpenLesson={openRecommendedLesson}
      onOpenAssignment={(assignmentId) => {
        const assignment = assignments.find((item) => item.id === assignmentId);
        if (assignment) openAssignment(assignment);
        else setError('Không tìm thấy bài tập được đề xuất.');
      }}
    />
    {onAskAI && <button className="ai-fab ui-inline-btn" type="button" onClick={onAskAI}><SystemIcon name="star" className="ui-icon-sm" /><span>Hỏi AI học gì?</span></button>}
  </>;
}