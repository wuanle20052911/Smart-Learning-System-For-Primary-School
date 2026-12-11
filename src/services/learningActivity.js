import { useEffect, useRef } from 'react';
import { authHeaders, readSession } from './api.js';

const MIN_LESSON_VIEW_SECONDS = 15;

// Ghi hoạt động ở nền; lỗi ghi nhận không được làm gián đoạn việc học.
// keepalive giúp yêu cầu vẫn gửi đi khi học sinh đóng tab hoặc chuyển trang.
export function recordLearningActivity(payload) {
  if (readSession()?.profile?.role !== 'student') return;
  try {
    fetch('/api/activities', {
      method: 'POST',
      headers: authHeaders(true),
      body: JSON.stringify(payload),
      keepalive: true
    }).catch(() => {});
  } catch {
    // Trình duyệt cũ có thể từ chối keepalive; bỏ qua.
  }
}

// Đo thời gian học sinh thực sự nhìn bài học (chỉ khi tab đang hiển thị),
// rồi ghi một lượt "xem bài" khi rời bài hoặc đóng tab.
export function useLessonViewTracking(lessonId) {
  const state = useRef({ visibleSince: null, seconds: 0, sent: false });

  useEffect(() => {
    if (!lessonId) return undefined;
    const tracker = { visibleSince: document.visibilityState === 'visible' ? Date.now() : null, seconds: 0, sent: false };
    state.current = tracker;

    const pause = () => {
      if (tracker.visibleSince) tracker.seconds += (Date.now() - tracker.visibleSince) / 1000;
      tracker.visibleSince = null;
    };
    const flush = () => {
      pause();
      if (tracker.sent || tracker.seconds < MIN_LESSON_VIEW_SECONDS) return;
      tracker.sent = true;
      recordLearningActivity({ type: 'lesson_view', lessonId, durationSeconds: Math.round(tracker.seconds) });
    };
    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        if (!tracker.visibleSince) tracker.visibleSince = Date.now();
      } else {
        pause();
      }
    };

    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', flush);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', flush);
      flush();
    };
  }, [lessonId]);
}
