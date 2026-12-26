import React, { useState } from 'react';
import SystemIcon from '../../components/SystemIcon.jsx';
import TeacherIcon from '../../components/TeacherIcon.jsx';
import { friendlyErrorMessage } from '../../services/errorMessages.js';

export default function TeacherAnalytics({ api, analytics, onRetry, onMessage }) {
  const [sendingId, setSendingId] = useState('');
  const [sentIds, setSentIds] = useState({});
  const [notice, setNotice] = useState({ type: '', text: '' });

  if (!analytics) return <section className="teacher-placeholder teacher-card"><span><TeacherIcon name="analytics" /></span><h2>Đang tải phân tích học tập...</h2><p>Dữ liệu sẽ được tổng hợp từ các bài làm đã lưu.</p></section>;
  const { overview, students, recentAttempts } = analytics;
  const studentById = new Map(students.map((student) => [student.student_id, student]));
  const riskAlerts = analytics.riskAlerts || [];

  const sendRiskEmails = async (alert = null) => {
    if (!api || sendingId) return;
    const key = alert ? alert.id : '__all__';
    setSendingId(key);
    setNotice({ type: '', text: '' });
    try {
      const result = await api('/api/attempts/analytics/send-risk-emails', {
        method: 'POST',
        body: JSON.stringify(alert ? { alertId: alert.id } : {})
      });
      const sent = Number(result?.sent) || 0;
      const skipped = Number(result?.skipped) || 0;
      if (sent > 0) {
        if (alert) setSentIds((current) => ({ ...current, [alert.id]: true }));
        else {
          const marked = {};
          riskAlerts.forEach((item) => { marked[item.id] = true; });
          setSentIds((current) => ({ ...current, ...marked }));
        }
        const studentName = alert ? (studentById.get(alert.student_id)?.student_name || 'học sinh') : '';
        const text = alert
          ? `Đã gửi ${sent} email cảnh báo tới phụ huynh của ${studentName}.`
          : `Đã gửi ${sent} email cảnh báo tới phụ huynh${skipped ? ` (${skipped} học sinh chưa liên kết phụ huynh)` : ''}.`;
        setNotice({ type: 'ok', text });
        onMessage?.(text);
      } else {
        const text = alert
          ? 'Học sinh này chưa liên kết tài khoản phụ huynh có email để nhận cảnh báo.'
          : 'Chưa gửi được email nào vì các học sinh bị cảnh báo chưa liên kết phụ huynh có email.';
        setNotice({ type: 'warn', text });
        onMessage?.(text);
      }
    } catch (error) {
      const text = friendlyErrorMessage(error, 'Không thể gửi email cảnh báo lúc này.');
      setNotice({ type: 'error', text });
      onMessage?.(text);
    } finally {
      setSendingId('');
    }
  };

  return <section className="teacher-analytics-view">
    <div className="analytics-intro"><div><span className="panel-kicker">LEARNING ANALYTICS</span><h2>Phân tích học tập</h2><p>Dữ liệu tổng hợp từ các bài làm học sinh của giáo viên.</p></div><button className="teacher-create" type="button" onClick={onRetry}><SystemIcon name="undo" /> Làm mới</button></div>
    <section className="teacher-metrics analytics-metrics"><article><span className="metric-icon blue"><TeacherIcon name="profile" /></span><div><small>Học sinh theo dõi</small><strong>{overview.studentCount}</strong><em>{overview.attemptCount} lượt làm bài</em></div></article><article><span className="metric-icon green"><TeacherIcon name="teacher-trophy" /></span><div><small>Điểm trung bình</small><strong>{overview.averageScore}%</strong><em>Trên các bài đã làm</em></div></article><article><span className="metric-icon yellow"><TeacherIcon name="completed" /></span><div><small>Độ chính xác</small><strong>{overview.accuracyRate}%</strong><em>Số câu đúng / tổng số câu</em></div></article><article><span className="metric-icon red"><TeacherIcon name="notifications" /></span><div><small>Cảnh báo nguy cơ cao</small><strong>{overview.supportCount}</strong><em>{overview.insufficientDataCount || 0} học sinh chưa đủ dữ liệu</em></div></article></section>
    <section className="teacher-card risk-alerts-card">
      <div className="card-heading">
        <div>
          <small>CẢNH BÁO ĐƯỢC LƯU</small>
          <h2>Học sinh cần giáo viên theo dõi</h2>
          <p>Mỗi cảnh báo được lưu riêng; thầy cô có thể bấm gửi email cảnh báo ngay cho phụ huynh đã liên kết.</p>
        </div>
        <div className="risk-alert-head-actions">
          <b>{riskAlerts.length} đang mở</b>
          {api && riskAlerts.length > 0 && (
            <button
              type="button"
              className="risk-email-all-btn"
              disabled={Boolean(sendingId)}
              onClick={() => sendRiskEmails(null)}
            >
              {sendingId === '__all__' ? 'Đang gửi…' : '📧 Gửi email cảnh báo tất cả'}
            </button>
          )}
        </div>
      </div>
      {notice.text && <p className={`risk-email-notice is-${notice.type}`} role="status">{notice.text}</p>}
      {riskAlerts.length ? <div className="risk-alert-list">{riskAlerts.map((alert) => {
        const student = studentById.get(alert.student_id);
        const isSending = sendingId === alert.id || sendingId === '__all__';
        const isSent = Boolean(sentIds[alert.id]);
        return <article className="risk-alert-item" key={alert.id}>
          <span className={`risk-alert-indicator ${alert.risk_level === 'Cao' ? 'high' : 'medium'}`}><TeacherIcon name={alert.risk_level === 'Cao' ? 'notifications' : 'reminder'} /></span>
          <div className="risk-alert-content">
            <div><strong>{student?.student_name || 'Học sinh'}</strong><em className={alert.risk_level === 'Cao' ? 'high' : 'medium'}>{alert.risk_level}</em></div>
            <p>{alert.reason}</p>
            <small>Cập nhật {new Date(alert.last_seen_at).toLocaleString('vi-VN')}{alert.risk_score !== null ? ` · Điểm TB ${alert.risk_score}%` : ''}</small>
          </div>
          {api && (
            <button
              type="button"
              className={`risk-email-btn${isSent ? ' is-sent' : ''}`}
              disabled={Boolean(sendingId)}
              onClick={() => sendRiskEmails(alert)}
              title="Gửi email cảnh báo đến phụ huynh đã liên kết"
            >
              {isSending ? 'Đang gửi…' : isSent ? '✓ Đã gửi email' : '📧 Gửi email'}
            </button>
          )}
        </article>;
      })}</div> : <div className="student-list-empty">Hiện không có cảnh báo đang mở.</div>}
    </section>
    <section className="teacher-card analytics-table-card"><div className="card-heading"><div><small>THEO DÕI HỌC SINH</small><h2>Học sinh và cảnh báo sớm</h2><p>Cảnh báo có lý do cụ thể; chưa đủ dữ liệu sẽ không kết luận rủi ro.</p></div></div>{students.length ? <div className="analytics-student-table"><div className="analytics-table-head"><span>Học sinh</span><span>Lượt làm</span><span>Điểm TB</span><span>Độ chính xác</span><span>Trạng thái</span></div>{students.map((student) => <div className="analytics-student-row" key={student.student_id}><div><strong>{student.student_name}</strong><small>{student.student_email}</small>{student.reasons?.map((reason) => <small className="analytics-risk-reason" key={reason}>• {reason}</small>)}</div><span>{student.attempts}</span><strong>{student.averageScore === null ? '—' : `${student.averageScore}%`}</strong><span>{student.accuracyRate === null ? '—' : `${student.accuracyRate}%`}{student.overdueAssignments > 0 && <small className="analytics-overdue-detail">{student.missedOverdueAssignments}/{student.overdueAssignments} bài quá hạn chưa nộp</small>}</span><em className={student.risk === 'Cao' ? 'high' : student.risk === 'Theo dõi' ? 'medium' : student.risk === 'Ổn định' ? 'low' : 'neutral'}>{student.risk}</em></div>)}</div> : <div className="student-list-empty">Chưa có học sinh hoặc dữ liệu để phân tích.</div>}</section>
    {analytics.recentResolvedAlerts?.length > 0 && <section className="teacher-card risk-alert-history"><div className="card-heading"><div><small>LỊCH SỬ CẢNH BÁO</small><h2>Cảnh báo đã đóng</h2></div></div>{analytics.recentResolvedAlerts.map((alert) => <article key={alert.id}><div><strong>{studentById.get(alert.student_id)?.student_name || 'Học sinh'}</strong><small>{alert.reason}</small></div><span>Đã đóng {alert.resolved_at ? new Date(alert.resolved_at).toLocaleDateString('vi-VN') : ''}</span></article>)}</section>}
    <section className="teacher-card analytics-recent-card"><div className="card-heading"><div><small>LỊCH SỬ GẦN ĐÂY</small><h2>Các bài làm mới nhất</h2></div></div>{recentAttempts.length ? recentAttempts.slice(0, 8).map((attempt) => <div className="analytics-attempt-row" key={attempt.id}><div><strong>{attempt.student_name}</strong><small>{attempt.title} · {new Date(attempt.created_at).toLocaleDateString('vi-VN')}</small></div><b>{attempt.score}/{attempt.total}</b></div>) : <div className="student-list-empty">Chưa có bài làm nào.</div>}</section>
  </section>;
}
