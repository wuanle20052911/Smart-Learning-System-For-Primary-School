import React, { useEffect, useMemo, useState } from 'react';
import './TeacherReportCard.css';
import { friendlyErrorMessage } from '../../services/errorMessages.js';

const ICON = (name) => `/public/img/report-card/${name}.png`;
const DEFAULT_AVATAR = '/public/img/avt/0ccb37e913a1419dc0063d7251243783.jpg';
const COMMENT_MAX = 1000;
const COMMENT_FIELDS = [
  ['strengths', 'star', 'Con làm tốt', 'Ví dụ: tính toán nhanh, nộp bài đúng hạn...'],
  ['improvements', 'seedling', 'Cố gắng thêm', 'Ví dụ: luyện thêm phần viết đoạn văn...'],
  ['parent_note', 'house', 'Gửi bố mẹ', 'Ví dụ: cùng con đọc sách 15 phút mỗi tối.']
];

const localDate = (date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

function defaultPeriod() {
  const today = new Date();
  const startYear = today.getMonth() >= 8 ? today.getFullYear() : today.getFullYear() - 1;
  return { from: `${startYear}-09-01`, to: localDate(today) };
}

const num = (value) => (value === null || value === undefined ? '—' : String(value).replace('.', ','));
const dayMonth = (value) => {
  const date = new Date(value);
  return `${String(date.getDate()).padStart(2, '0')}/${String(date.getMonth() + 1).padStart(2, '0')}`;
};
const fullDate = (value) => new Date(`${value}T00:00:00`).toLocaleDateString('vi-VN');
const firstName = (name) => (name || '').trim().split(/\s+/).pop();

function scoreTone(score) {
  if (score >= 9) return 'a';
  if (score >= 8) return 'b';
  if (score >= 5) return 'c';
  return 'd';
}

function ScoreChart({ timeline }) {
  if (!timeline.length) return <p className="rc-empty">Chưa có bài nộp trong kỳ này.</p>;
  const scores = timeline.map((point) => point.score);
  const yMin = Math.min(...scores) < 5 ? 0 : 5;
  const step = yMin === 0 ? 2 : 1;
  const [left, right, top, bottom] = [40, 420, 25, 150];
  const y = (score) => bottom - ((score - yMin) / (10 - yMin)) * (bottom - top);
  const x = (index) => (timeline.length === 1 ? (left + right) / 2 : left + (index * (right - left)) / (timeline.length - 1));
  const points = timeline.map((point, index) => [x(index), y(point.score)]);
  const line = points.map(([px, py], index) => `${index ? 'L' : 'M'}${px.toFixed(1)},${py.toFixed(1)}`).join(' ');
  const area = `${line} L${points[points.length - 1][0].toFixed(1)},${bottom} L${points[0][0].toFixed(1)},${bottom} Z`;
  const highest = scores.indexOf(Math.max(...scores));
  const lowest = scores.indexOf(Math.min(...scores));
  const ticks = [];
  for (let value = yMin; value <= 10; value += step) ticks.push(value);
  const labelIndexes = [...new Set([0, Math.floor((timeline.length - 1) / 2), timeline.length - 1])];
  return <svg viewBox="0 0 440 172" className="rc-chart" role="img" aria-label="Điểm từng bài theo thời gian nộp">
    <defs><linearGradient id="rc-area" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#6b46d9" stopOpacity=".22" /><stop offset="1" stopColor="#6b46d9" stopOpacity="0" /></linearGradient></defs>
    <rect x="30" y={top} width="400" height={y(8.5) - top} fill="#eefaf0" />
    <text x="426" y={top + 11} textAnchor="end" className="rc-chart-band">Hoàn thành tốt ≥ 8,5</text>
    {ticks.map((value) => <g key={value}><line x1="30" x2="430" y1={y(value)} y2={y(value)} stroke="#ece8fb" /><text x="24" y={y(value) + 4} textAnchor="end" className="rc-chart-tick">{value}</text></g>)}
    <path d={area} fill="url(#rc-area)" />
    <path d={line} fill="none" stroke="#6b46d9" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" />
    {points.map(([px, py], index) => <circle key={timeline[index].assignment_id} cx={px} cy={py} r="5.5" stroke="#fff" strokeWidth="2"
      fill={index === highest && scores.length > 1 ? '#1d8f45' : index === lowest && scores.length > 1 ? '#d28a00' : '#6b46d9'}><title>{`${timeline[index].title}: ${num(timeline[index].score)}`}</title></circle>)}
    {scores.length > 1 && <>
      <text x={points[highest][0]} y={points[highest][1] - 10} textAnchor="middle" className="rc-chart-note good">Cao nhất</text>
      <text x={points[lowest][0]} y={Math.min(points[lowest][1] + 18, bottom + 2)} textAnchor="middle" className="rc-chart-note low">Thấp nhất</text>
    </>}
    {labelIndexes.map((index) => <text key={index} x={points[index][0]} y="166" textAnchor="middle" className="rc-chart-tick">{dayMonth(timeline[index].submitted_at)}</text>)}
  </svg>;
}

function Donut({ summary }) {
  const finished = summary.assigned - summary.pending;
  const percent = finished ? Math.round((summary.on_time / finished) * 100) : 0;
  const circumference = 2 * Math.PI * 40;
  return <div className="rc-donut-row">
    <svg viewBox="0 0 100 100" width="72" height="72" role="img" aria-label={`${percent}% bài nộp đúng hạn`}>
      <circle cx="50" cy="50" r="40" fill="none" stroke="#fdd7e0" strokeWidth="14" />
      {percent > 0 && <circle cx="50" cy="50" r="40" fill="none" stroke="#1d8f45" strokeWidth="14" strokeLinecap="round"
        strokeDasharray={`${(percent / 100) * circumference} ${circumference}`} transform="rotate(-90 50 50)" />}
      <text x="50" y="55" textAnchor="middle" className="rc-donut-text">{finished ? `${percent}%` : '—'}</text>
    </svg>
    <div className="rc-legend">
      <div><i className="ok" /> {summary.on_time} bài nộp đúng hạn</div>
      {summary.late > 0 && <div><i className="late" /> {summary.late} bài nộp muộn</div>}
      <div><i className="bad" /> {summary.overdue} bài quá hạn chưa nộp</div>
      {summary.pending > 0 && <div className="muted">{summary.pending} bài chưa đến hạn</div>}
    </div>
  </div>;
}

export default function TeacherReportCard({ api, classes = [], onMessage }) {
  const [classId, setClassId] = useState(classes[0]?.id || '');
  const [students, setStudents] = useState([]);
  const [studentId, setStudentId] = useState('');
  const [period, setPeriod] = useState(defaultPeriod);
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [comment, setComment] = useState({ strengths: '', improvements: '', parent_note: '' });
  const [savedComment, setSavedComment] = useState(null);
  const [commentsHint, setCommentsHint] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!classId && classes[0]?.id) setClassId(classes[0].id);
  }, [classId, classes]);

  useEffect(() => {
    setStudents([]);
    setStudentId('');
    setReport(null);
    setError('');
    if (!classId) return;
    let active = true;
    api(`/api/catalog/classes/${classId}/students`)
      .then((data) => {
        if (!active) return;
        const list = data.students || [];
        setStudents(list);
        setStudentId(list[0]?.id || '');
      })
      .catch((loadError) => active && setError(friendlyErrorMessage(loadError)));
    return () => { active = false; };
  }, [api, classId]);

  useEffect(() => {
    if (!classId || !studentId) return;
    if (period.from > period.to) { setError('Ngày bắt đầu phải trước ngày kết thúc.'); return; }
    let active = true;
    setLoading(true);
    setError('');
    const params = new URLSearchParams(period);
    api(`/api/report-cards/${classId}/${studentId}?${params}`)
      .then((data) => {
        if (!active) return;
        setReport(data.report);
        setCommentsHint(data.comments_available ? '' : data.comments_hint || '');
        const { strengths, improvements, parent_note: parentNote, updated_at: updatedAt } = data.report.comment;
        setComment({ strengths, improvements, parent_note: parentNote });
        setSavedComment({ strengths, improvements, parent_note: parentNote, updated_at: updatedAt });
      })
      .catch((loadError) => { if (active) { setReport(null); setError(friendlyErrorMessage(loadError)); } })
      .finally(() => active && setLoading(false));
    return () => { active = false; };
  }, [api, classId, studentId, period]);

  const dirty = useMemo(() => savedComment && COMMENT_FIELDS.some(([key]) => comment[key] !== savedComment[key]), [comment, savedComment]);

  const saveComment = async () => {
    setSaving(true);
    try {
      const data = await api(`/api/report-cards/${classId}/${studentId}/comment`, { method: 'PUT', body: JSON.stringify(comment) });
      setSavedComment(data.comment);
      setComment({ strengths: data.comment.strengths, improvements: data.comment.improvements, parent_note: data.comment.parent_note });
      onMessage?.('Đã lưu nhận xét phiếu điểm.');
    } catch (saveError) {
      onMessage?.(`Không thể lưu nhận xét: ${friendlyErrorMessage(saveError)}`);
    } finally {
      setSaving(false);
    }
  };

  const print = () => {
    if (dirty && !window.confirm('Nhận xét chưa được lưu. Vẫn in phiếu?')) return;
    window.print();
  };

  const summary = report?.summary;
  const maxBucket = report ? Math.max(1, ...report.distribution.map((bucket) => bucket.count)) : 1;
  const hasComment = COMMENT_FIELDS.some(([key]) => comment[key].trim());

  return <section className="teacher-card rc-panel">
    <div className="rc-toolbar rc-no-print">
      <div className="rc-toolbar-title"><img src={ICON('clipboard')} alt="" /><div><h3>Phiếu điểm học sinh</h3><small>Điểm từng bài luyện tập trên hệ thống · thang 10</small></div></div>
      <label>Lớp<select value={classId} onChange={(event) => setClassId(event.target.value)}>
        <option value="">Chọn lớp</option>
        {classes.map((item) => <option value={item.id} key={item.id}>{item.name}{item.grade ? ` · ${item.grade}` : ''}</option>)}
      </select></label>
      <label>Học sinh<select value={studentId} onChange={(event) => setStudentId(event.target.value)} disabled={!students.length}>
        {!students.length && <option value="">Lớp chưa có học sinh</option>}
        {students.map((student) => <option value={student.id} key={student.id}>{student.full_name || student.email}</option>)}
      </select></label>
      <label>Từ ngày<input type="date" value={period.from} max={period.to} onChange={(event) => event.target.value && setPeriod((value) => ({ ...value, from: event.target.value }))} /></label>
      <label>Đến ngày<input type="date" value={period.to} min={period.from} onChange={(event) => event.target.value && setPeriod((value) => ({ ...value, to: event.target.value }))} /></label>
      <button className="teacher-create rc-print" type="button" onClick={print} disabled={!report || loading}><img src={ICON('printer')} alt="" />In phiếu</button>
    </div>

    {!classes.length ? <p className="rc-state">Bạn chưa phụ trách lớp nào.</p>
      : error ? <p className="rc-state rc-error" role="alert">{error}</p>
        : loading && !report ? <p className="rc-state">Đang tải phiếu điểm...</p>
          : !report ? <p className="rc-state">Chọn lớp và học sinh để xem phiếu điểm.</p>
            : <div className={`rc-scroll${loading ? ' is-loading' : ''}`}><article className="rc-sheet">
              <div className="rc-school"><span>{report.class.name}{report.class.grade ? ` · ${report.class.grade}` : ''}</span><span>Lập ngày {new Date(report.generated_at).toLocaleDateString('vi-VN')}</span></div>

              <div className="rc-hero">
                <img className="rc-avatar" src={report.student.avatar_url || DEFAULT_AVATAR} alt="" />
                <div>
                  <h1>Phiếu điểm của em <small>Từ {fullDate(report.period.from)} đến {fullDate(report.period.to)}</small></h1>
                  <div className="rc-name">{report.student.full_name}</div>
                  <div className="rc-chips">
                    <span className="rc-chip"><img src={ICON('graduation-cap')} alt="" />{report.class.name}</span>
                    {report.teacher_name && <span className="rc-chip g"><img src={ICON('teacher')} alt="" />GV: {report.teacher_name}</span>}
                  </div>
                </div>
                <div className="rc-medal">
                  <div className="rc-ring" style={{ '--pct': `${(summary.average ?? 0) * 10}%` }}><div className="rc-ring-inner"><div><div className="rc-num">{num(summary.average)}</div><small>điểm TB</small></div></div></div>
                  {summary.level && <div className={`rc-level ${summary.level.key}`}><img src={ICON('check')} alt="" />{summary.level.label}</div>}
                </div>
              </div>

              <div className="rc-stats">
                <div className="rc-stat s1"><img src={ICON('books')} alt="" /><div><div className="rc-num">{summary.submitted}/{summary.assigned}</div><div className="rc-label">bài đã nộp</div></div></div>
                <div className="rc-stat s2"><img src={ICON('bullseye')} alt="" /><div><div className="rc-num">{summary.correct_rate === null ? '—' : `${summary.correct_rate}%`}</div><div className="rc-label">câu trả lời đúng</div></div></div>
                <div className="rc-stat s3"><img src={ICON('trophy')} alt="" /><div><div className="rc-num">{num(summary.highest)}</div><div className="rc-label">điểm cao nhất</div></div></div>
                <div className="rc-stat s4"><img src={ICON('alarm-clock')} alt="" /><div><div className="rc-num">{summary.overdue}</div><div className="rc-label">bài quá hạn</div></div></div>
              </div>

              <div className="rc-grid">
                <div className="rc-card"><h3><img src={ICON('chart-up')} alt="" />Hành trình điểm số</h3><ScoreChart timeline={report.timeline} /></div>
                <div className="rc-card">
                  <h3><img src={ICON('bar-chart')} alt="" />Phân bố điểm</h3>
                  <div className="rc-dist">{report.distribution.map((bucket, index) => <div className="rc-dist-row" key={bucket.key}>
                    <span>{bucket.label}</span>
                    <div className="rc-bar"><span className={`tone-${index}`} style={{ width: `${(bucket.count / maxBucket) * 100}%` }} /></div>
                    <b className={`tone-${index}`}>{bucket.count}</b>
                  </div>)}</div>
                  <Donut summary={summary} />
                </div>
              </div>

              <div className="rc-grid">
                <div className="rc-card">
                  <h3><img src={ICON('open-book')} alt="" />Điểm từng bài</h3>
                  {report.items.length ? <table className="rc-table">
                    <thead><tr><th /><th>Bài tập</th><th className="c">Ngày nộp</th><th className="c">Đúng</th><th className="c">Điểm</th></tr></thead>
                    <tbody>{report.items.map((item, index) => <tr key={item.assignment_id}>
                      <td className="rc-stt">{index + 1}</td>
                      <td>{item.title}{item.feedback && <div className="rc-feedback">{item.feedback}</div>}</td>
                      <td className="c">{item.submitted_at ? <>{dayMonth(item.submitted_at)}{item.on_time === false && <small className="rc-late">muộn</small>}</> : '—'}</td>
                      <td className="c">{item.status === 'submitted' ? `${item.correct_count}/${item.total_questions}` : '—'}</td>
                      <td className="c">{item.status === 'submitted' ? <span className={`rc-pill p-${scoreTone(item.score)}`}>{num(item.score)}</span>
                        : item.status === 'overdue' ? <span className="rc-pill p-x">Quá hạn</span> : <span className="rc-pill p-n">Chưa nộp</span>}</td>
                    </tr>)}</tbody>
                  </table> : <p className="rc-empty">Không có bài tập nào được giao trong kỳ này.</p>}
                </div>

                <div className="rc-side">
                  <div className="rc-note">
                    <div className="rc-note-head"><img src={ICON('speech')} alt="" />Lời nhắn của giáo viên gửi {firstName(report.student.full_name)}</div>
                    {COMMENT_FIELDS.map(([key, icon, label, placeholder]) => <div className={`rc-note-field${comment[key].trim() ? '' : ' is-empty'}`} key={key}>
                      <div className="rc-note-label"><img src={ICON(icon)} alt="" /><b>{label}:</b></div>
                      <textarea className="rc-no-print" value={comment[key]} maxLength={COMMENT_MAX} rows={2} placeholder={placeholder}
                        onChange={(event) => setComment((value) => ({ ...value, [key]: event.target.value }))} disabled={Boolean(commentsHint)} />
                      <p className="rc-print-only">{comment[key]}</p>
                    </div>)}
                    {!hasComment && <p className="rc-print-only rc-note-blank">&nbsp;</p>}
                    <div className="rc-note-actions rc-no-print">
                      {commentsHint ? <small className="rc-error">{commentsHint}</small>
                        : <small>{dirty ? 'Có thay đổi chưa lưu' : savedComment?.updated_at ? `Đã lưu lúc ${new Date(savedComment.updated_at).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })} ${dayMonth(savedComment.updated_at)}` : 'Chưa có nhận xét'}</small>}
                      <button className="teacher-create" type="button" onClick={saveComment} disabled={saving || !dirty || Boolean(commentsHint)}>{saving ? 'Đang lưu...' : 'Lưu nhận xét'}</button>
                    </div>
                  </div>
                  <div className="rc-sign">
                    <div><b><img src={ICON('writing-hand')} alt="" />Phụ huynh</b><div className="rc-sign-space" /></div>
                    <div><b><img src={ICON('teacher')} alt="" />Giáo viên</b><div className="rc-sign-space" />{report.teacher_name}</div>
                  </div>
                </div>
              </div>

              <div className="rc-foot"><span>Điểm bài luyện tập trên hệ thống, quy đổi thang 10 · lấy bài nộp gần nhất</span><span>Smart Learning System</span></div>
            </article></div>}
  </section>;
}
