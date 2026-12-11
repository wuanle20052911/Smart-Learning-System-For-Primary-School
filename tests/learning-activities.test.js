const test = require('node:test');
const assert = require('node:assert/strict');
const { normalizeClientActivity, toTimelineItem } = require('../services/learningActivity');
const { assessStudentRisk, summarizeActivities } = require('../services/riskAssessment');
const { buildActivity } = require('../services/parentInsights');

const DAY = 24 * 60 * 60 * 1000;
const NOW = Date.parse('2026-12-10T08:00:00Z');
const LESSON_ID = '3f2a8c1e-5b4d-4e6f-8a9b-1c2d3e4f5a6b';
const at = (daysAgo) => new Date(NOW - daysAgo * DAY).toISOString();
const view = (daysAgo, minutes) => ({ student_id: 's1', activity_type: 'lesson_view', duration_seconds: minutes * 60, created_at: at(daysAgo) });
const noScores = { attempts: [], overdueAssignments: [], submittedOverdueAssignments: [] };

test('client activity accepts lesson views and game results only', () => {
  assert.deepEqual(normalizeClientActivity({ type: 'lesson_view', lessonId: LESSON_ID, durationSeconds: 95.6 }).activity, {
    activity_type: 'lesson_view', lesson_id: LESSON_ID, title: '', duration_seconds: 96, metadata: {}
  });
  const game = normalizeClientActivity({ type: 'game_play', lessonId: LESSON_ID, gameType: 'open-box', score: 4, total: 5, durationSeconds: 70, title: 'Mở hộp' }).activity;
  assert.equal(game.score, 4);
  assert.deepEqual(game.metadata, { game_type: 'open-box' });

  assert.match(normalizeClientActivity({ type: 'quiz_attempt' }).error, /Loại hoạt động/);
  assert.match(normalizeClientActivity({ type: 'ai_chat' }).error, /Loại hoạt động/);
  assert.match(normalizeClientActivity({ type: 'lesson_view', lessonId: LESSON_ID, durationSeconds: 5 }).error, /quá ngắn/);
  assert.match(normalizeClientActivity({ type: 'lesson_view', durationSeconds: 60 }).error, /Thiếu mã bài học/);
  assert.match(normalizeClientActivity({ type: 'lesson_view', lessonId: 'abc', durationSeconds: 60 }).error, /Mã bài học/);
  assert.match(normalizeClientActivity({ type: 'game_play', gameType: 'open-box', score: 6, total: 5, durationSeconds: 1 }).error, /Kết quả/);
  assert.equal(normalizeClientActivity({ type: 'lesson_view', lessonId: LESSON_ID, durationSeconds: 99999 }).activity.duration_seconds, 14400);
});

test('timeline items show percent for quizzes and saved percent for assignments', () => {
  assert.equal(toTimelineItem({ id: '1', activity_type: 'quiz_attempt', score: 7, total: 10, metadata: {} }).percent, 70);
  assert.equal(toTimelineItem({ id: '2', activity_type: 'assignment_submit', score: 3, total: 4, metadata: { percent: 75 } }).percent, 75);
  assert.equal(toTimelineItem({ id: '3', activity_type: 'ai_chat', score: null, total: null, metadata: {} }).percent, null);
});

test('activity summary counts only lesson and assignment time per week', () => {
  const summary = summarizeActivities([
    view(1, 20), view(3, 10),
    { activity_type: 'game_play', duration_seconds: 600, created_at: at(2) },
    { activity_type: 'assignment_submit', duration_seconds: 900, created_at: at(9) },
    view(10, 30)
  ], NOW);
  assert.equal(summary.inactiveDays, 1);
  assert.equal(summary.currentWeekMinutes, 30);
  assert.equal(summary.previousWeekMinutes, 45);
});

test('inactivity raises watch then high risk only for students with history', () => {
  const history = (lastDaysAgo) => [0, 1, 2, 3, 4].map((offset) => view(lastDaysAgo + offset, 10));
  assert.equal(assessStudentRisk({ ...noScores, activities: history(2), now: NOW }).risk, 'Ổn định');
  const watch = assessStudentRisk({ ...noScores, activities: history(8), now: NOW });
  assert.equal(watch.risk, 'Theo dõi');
  assert.match(watch.reasons[0], /8 ngày học liên tiếp/);
  assert.equal(assessStudentRisk({ ...noScores, activities: history(15), now: NOW }).risk, 'Cao');
  assert.equal(assessStudentRisk({ ...noScores, activities: history(30).slice(0, 2), now: NOW }).risk, 'Chưa đủ dữ liệu');
  assert.equal(assessStudentRisk({ ...noScores, activities: null, now: NOW }).risk, 'Chưa đủ dữ liệu');
});

test('a sharp drop in weekly study time is flagged for follow-up', () => {
  const activities = [view(1, 5), view(2, 5), view(8, 20), view(9, 20), view(10, 20)];
  const result = assessStudentRisk({ ...noScores, activities, now: NOW });
  assert.equal(result.risk, 'Theo dõi');
  assert.match(result.reasons[0], /giảm 83% \(60 → 10 phút\)/);
  assert.equal(result.studyMinutes7d, 10);
  const steady = [view(1, 25), view(2, 25), view(8, 20), view(9, 20), view(10, 20)];
  assert.equal(assessStudentRisk({ ...noScores, activities: steady, now: NOW }).risk, 'Ổn định');
});

test('parent activity days add minutes and new activity kinds without double counting', () => {
  const activity = buildActivity({
    attempts: [{ score: 8, total: 10, created_at: at(0) }],
    submissions: [],
    completions: [],
    learningActivities: [
      view(0, 12),
      { activity_type: 'game_play', duration_seconds: 300, created_at: at(0) },
      { activity_type: 'ai_chat', created_at: at(0) },
      { activity_type: 'quiz_attempt', created_at: at(0) },
      { activity_type: 'assignment_submit', duration_seconds: 480, created_at: at(8) }
    ],
    now: NOW
  });
  const today = activity.days[activity.days.length - 1];
  assert.equal(today.minutes, 12);
  assert.equal(today.lesson_views, 1);
  assert.equal(today.games, 1);
  assert.equal(today.ai_chats, 1);
  assert.equal(today.attempts, 1);
  assert.equal(today.activities, 4);
  assert.equal(activity.minutes_7, 12);
  assert.equal(activity.minutes_prev_7, 8);
  assert.equal(activity.tracks_time, true);
});

const { normalizeSchoolBreaks, countSchoolDaysAfter, schoolDaysWindowStart } = require('../services/schoolBreaks');

test('school breaks are validated and sorted', () => {
  assert.deepEqual(normalizeSchoolBreaks([
    { name: ' Nghỉ hè ', start: '2026-06-01', end: '2026-08-31' },
    { name: 'Tết', start: '2026-02-14', end: '2026-02-22' }
  ]).breaks, [
    { name: 'Tết', start: '2026-02-14', end: '2026-02-22' },
    { name: 'Nghỉ hè', start: '2026-06-01', end: '2026-08-31' }
  ]);
  assert.match(normalizeSchoolBreaks([{ name: 'X', start: '2026-02-30', end: '2026-03-01' }]).error, /không hợp lệ/);
  assert.match(normalizeSchoolBreaks([{ name: 'X', start: '2026-03-02', end: '2026-03-01' }]).error, /phải sau/);
  assert.match(normalizeSchoolBreaks([{ name: '', start: '2026-03-01', end: '2026-03-01' }]).error, /tên/);
  assert.match(normalizeSchoolBreaks([{ name: 'X', start: '2026-01-01', end: '2026-12-31' }]).error, /tối đa 120/);
  assert.match(normalizeSchoolBreaks('x').error, /không hợp lệ/);
});

test('school day counting skips break days', () => {
  const breaks = [{ name: 'Tết', start: '2026-12-03', end: '2026-12-07' }];
  assert.equal(countSchoolDaysAfter('2026-12-01', '2026-12-10', breaks), 4);
  assert.equal(countSchoolDaysAfter('2026-12-01', '2026-12-10', []), 9);
  assert.equal(schoolDaysWindowStart('2026-12-10', 6, breaks), '2026-11-30');
});

test('no inactivity or study-drop alert during or just after a school break', () => {
  const history = [16, 17, 18, 19, 20].map((daysAgo) => view(daysAgo, 10));
  // Hôm nay (10/12) đang nghỉ: không cảnh báo dù đã 16 ngày không học.
  const onBreak = [{ name: 'Nghỉ giữa kỳ', start: '2026-11-25', end: '2026-12-12' }];
  assert.equal(assessStudentRisk({ ...noScores, activities: history, schoolBreaks: onBreak, now: NOW }).risk, 'Ổn định');
  // Kỳ nghỉ đã qua: chỉ còn 3 ngày học bị bỏ (8–10/12), chưa tới ngưỡng theo dõi.
  const pastBreak = [{ name: 'Nghỉ giữa kỳ', start: '2026-11-25', end: '2026-12-07' }];
  assert.equal(assessStudentRisk({ ...noScores, activities: history, schoolBreaks: pastBreak, now: NOW }).risk, 'Ổn định');
  // Không có lịch nghỉ thì 16 ngày là mức Cao.
  assert.equal(assessStudentRisk({ ...noScores, activities: history, now: NOW }).risk, 'Cao');

  const dropping = [view(1, 5), view(2, 5), view(8, 20), view(9, 20), view(10, 20)];
  const recentBreak = [{ name: 'Lễ', start: '2026-12-04', end: '2026-12-05' }];
  assert.equal(assessStudentRisk({ ...noScores, activities: dropping, schoolBreaks: recentBreak, now: NOW }).risk, 'Ổn định');
});

test('AI chat is logged for students only when the question was answered, not refused', async (t) => {
  const { EventEmitter } = require('node:events');
  const learningActivityModel = require('../models/learningActivityModel');
  const recorded = [];
  t.mock.method(learningActivityModel, 'record', async (studentId, activity) => { recorded.push({ studentId, activity }); });
  const { recordAIChatOnSuccess } = require('../controllers/learningActivityController');
  const finish = (role, { status = 200, refused = false } = {}) => {
    const res = Object.assign(new EventEmitter(), { statusCode: status, locals: refused ? { aiChatRefused: true } : {} });
    recordAIChatOnSuccess({ profile: { role }, user: { id: `${role}-1` } }, res);
    res.emit('finish');
  };
  finish('student');
  finish('student', { refused: true });
  finish('student', { status: 504 });
  finish('teacher');
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(recorded.length, 1);
  assert.equal(recorded[0].studentId, 'student-1');
  assert.equal(recorded[0].activity.activity_type, 'ai_chat');
});
