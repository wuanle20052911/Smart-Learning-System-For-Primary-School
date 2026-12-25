import React, { useCallback, useEffect, useState } from 'react';
import { friendlyErrorMessage } from '../services/errorMessages.js';
import SystemIcon from './SystemIcon.jsx';

const TYPE_ICONS = {
  lesson_view: 'lesson',
  lesson_complete: 'badge',
  quiz_attempt: 'in-progress',
  assignment_submit: 'assignment',
  game_play: 'video-lesson',
  ai_chat: 'messages'
};

const VIETNAM_OFFSET_MS = 7 * 60 * 60 * 1000;

function vietnamParts(value) {
  const shifted = new Date(new Date(value).getTime() + VIETNAM_OFFSET_MS).toISOString();
  return { day: shifted.slice(0, 10), time: shifted.slice(11, 16) };
}

function dayHeading(dayKey) {
  const today = vietnamParts(Date.now()).day;
  const yesterday = vietnamParts(Date.now() - 86400000).day;
  if (dayKey === today) return 'Hôm nay';
  if (dayKey === yesterday) return 'Hôm qua';
  const [year, month, day] = dayKey.split('-');
  const weekday = ['Chủ nhật', 'Thứ hai', 'Thứ ba', 'Thứ tư', 'Thứ năm', 'Thứ sáu', 'Thứ bảy'][new Date(`${dayKey}T00:00:00Z`).getUTCDay()];
  return `${weekday}, ${Number(day)}/${Number(month)}/${year}`;
}

function formatDuration(seconds) {
  if (!seconds) return '';
  if (seconds < 60) return `${seconds} giây`;
  const minutes = Math.round(seconds / 60);
  return minutes < 60 ? `${minutes} phút` : `${Math.floor(minutes / 60)} giờ ${minutes % 60} phút`;
}

function describeResult(item) {
  if (item.type === 'assignment_submit' && item.percent !== null) {
    return item.total ? `${item.score}/${item.total} câu đúng · ${item.percent}%` : `${item.percent}%`;
  }
  if (item.total) return `${item.score}/${item.total} câu đúng`;
  return '';
}

function groupByDay(items) {
  const groups = [];
  items.forEach((item) => {
    const { day, time } = vietnamParts(item.created_at);
    if (!groups.length || groups[groups.length - 1].day !== day) groups.push({ day, items: [], seconds: 0 });
    const group = groups[groups.length - 1];
    group.items.push({ ...item, time });
    if (item.type === 'lesson_view' || item.type === 'assignment_submit') group.seconds += item.duration_seconds || 0;
  });
  return groups;
}

export default function ParentTimeline({ api, studentId, onOpenReview }) {
  const [items, setItems] = useState([]);
  const [nextBefore, setNextBefore] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async (before = null) => {
    setLoading(true);
    setError('');
    try {
      const query = before ? `?before=${encodeURIComponent(before)}` : '';
      const data = await api(`/api/parents/children/${studentId}/activities${query}`);
      setItems((current) => (before ? [...current, ...data.items] : data.items));
      setNextBefore(data.next_before);
    } catch (loadError) {
      setError(friendlyErrorMessage(loadError, 'Không thể tải nhật ký học tập của con.'));
    } finally {
      setLoading(false);
    }
  }, [api, studentId]);

  useEffect(() => {
    setItems([]);
    setNextBefore(null);
    load();
  }, [load]);

  const groups = groupByDay(items);

  return <div className="parent-timeline">
    {error && <p className="parent-muted" role="alert">{error}</p>}
    {!error && !loading && !items.length && <p className="parent-muted">Chưa có hoạt động học tập nào được ghi lại.</p>}
    {groups.map((group) => <section className="parent-timeline-day" key={group.day} aria-label={dayHeading(group.day)}>
      <header>
        <h4>{dayHeading(group.day)}</h4>
        <small>{group.items.length} hoạt động{group.seconds >= 60 ? ` · khoảng ${formatDuration(group.seconds)} học` : ''}</small>
      </header>
      <ol>
        {group.items.map((item) => {
          const result = describeResult(item);
          const duration = item.type === 'ai_chat' ? '' : formatDuration(item.duration_seconds);
          const reviewKind = item.type === 'quiz_attempt' ? 'attempt' : item.type === 'assignment_submit' ? 'submission' : null;
          return <li key={item.id} className={`type-${item.type}`}>
            <time>{item.time}</time>
            <span className="parent-timeline-icon" aria-hidden="true">
              {TYPE_ICONS[item.type] ? <SystemIcon name={TYPE_ICONS[item.type]} className="ui-icon-md" /> : '•'}
            </span>
            <div>
              <strong>{item.label}{item.title && item.type !== 'ai_chat' ? `: ${item.title}` : ''}</strong>
              {(result || duration) && <small>{[result, duration && `${duration}`].filter(Boolean).join(' · ')}</small>}
            </div>
            {reviewKind && item.source_id
              ? <button type="button" className="parent-review-open" onClick={() => onOpenReview(reviewKind, item.source_id, item.title)}>Xem lại</button>
              : <span />}
          </li>;
        })}
      </ol>
    </section>)}
    {loading && <p className="parent-muted">Đang tải nhật ký...</p>}
    {!loading && nextBefore && <button type="button" className="parent-timeline-more" onClick={() => load(nextBefore)}>Xem hoạt động cũ hơn</button>}
  </div>;
}
