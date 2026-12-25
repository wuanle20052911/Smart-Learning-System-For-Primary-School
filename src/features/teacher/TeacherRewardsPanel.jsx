import React, { useEffect, useState } from 'react';
import SystemIcon from '../../components/SystemIcon.jsx';
import { friendlyErrorMessage } from '../../services/errorMessages.js';

export default function TeacherRewardsPanel({ api, classes = [], onMessage }) {
  const [classId, setClassId] = useState(classes[0]?.id || '');
  const [students, setStudents] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [openStudentId, setOpenStudentId] = useState('');
  const [txList, setTxList] = useState([]);
  const [txLoading, setTxLoading] = useState(false);

  useEffect(() => {
    if (!classId && classes[0]?.id) setClassId(classes[0].id);
  }, [classId, classes]);

  useEffect(() => {
    if (!classId) {
      setStudents([]);
      return;
    }
    let active = true;
    setLoading(true);
    setError('');
    setOpenStudentId('');
    api(`/api/avatar/teacher/classes/${encodeURIComponent(classId)}/rewards`)
      .then((data) => { if (active) setStudents(data.students || []); })
      .catch((err) => {
        if (active) setError(friendlyErrorMessage(err, 'Không thể tải điểm thưởng của lớp.'));
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [api, classId]);

  const toggleHistory = async (student) => {
    if (openStudentId === student.student_id) {
      setOpenStudentId('');
      setTxList([]);
      return;
    }
    setOpenStudentId(student.student_id);
    setTxList([]);
    setTxLoading(true);
    try {
      const data = await api(`/api/avatar/teacher/students/${encodeURIComponent(student.student_id)}/transactions`);
      setTxList(data.transactions || []);
    } catch (err) {
      onMessage?.(`Không thể tải lịch sử giao dịch: ${friendlyErrorMessage(err)}`);
    } finally {
      setTxLoading(false);
    }
  };

  return (
    <section className="teacher-card student-list-panel">
      <div className="student-list-head">
        <div>
          <span className="panel-kicker">LEARNING COINS &amp; THÀNH TÍCH</span>
          <h2>Điểm thưởng học sinh theo lớp</h2>
          <p>Theo dõi số dư Learning Coins, lịch sử nhận/tiêu điểm và huy hiệu thành tích của học sinh trong lớp phụ trách.</p>
        </div>
        <select value={classId} onChange={(e) => setClassId(e.target.value)} aria-label="Chọn lớp học">
          <option value="">Chọn lớp</option>
          {classes.map((item) => (
            <option key={item.id} value={item.id}>{item.name} · {item.grade}</option>
          ))}
        </select>
      </div>

      {error && <p className="message error" role="alert">{error}</p>}
      {loading ? (
        <p className="student-list-empty">Đang tải dữ liệu điểm thưởng...</p>
      ) : !classId ? (
        <p className="student-list-empty">Bạn chưa có lớp phụ trách.</p>
      ) : students.length ? (
        <div className="student-list-table">
          {students.map((student, idx) => (
            <React.Fragment key={student.student_id}>
              <article className="student-list-row">
                <span className="student-number">{idx + 1}</span>
                <span className="student-list-avatar" aria-hidden="true">
                  <img src={student.avatar_gender === 'girl' ? '/img/avatar hs nữ.png' : '/img/avatar hs nam.png'} alt="" />
                </span>
                <div>
                  <strong>{student.full_name}</strong>
                  <small>{student.email}{student.avatar_name ? ` · Bạn đồng hành: ${student.avatar_name}` : ''}</small>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <strong style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                    <SystemIcon name="star" className="avatar-ui-icon-xs" /> {student.balance} xu
                  </strong>
                  <small style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 4 }}>
                    Tích lũy: {student.lifetime_earned} · Tiêu: {student.lifetime_spent} · <SystemIcon name="teacher-trophy" className="avatar-ui-icon-tiny" /> {student.achievement_count}
                  </small>
                </div>
                <button type="button" className="student-profile-button" onClick={() => toggleHistory(student)}>
                  {openStudentId === student.student_id ? 'Ẩn lịch sử' : 'Lịch sử xu'}
                </button>
              </article>

              {openStudentId === student.student_id && (
                <section className="student-competency-profile" aria-label={`Lịch sử điểm thưởng ${student.full_name}`}>
                  <div className="student-competency-heading">
                    <div>
                      <span className="panel-kicker">THÀNH TÍCH &amp; GIAO DỊCH</span>
                      <h3>{student.full_name}</h3>
                    </div>
                    <span>{student.achievements?.length || 0} huy hiệu</span>
                  </div>
                  {student.achievements?.length > 0 && (
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
                      {student.achievements.map((a) => (
                        <span key={a.achievement_key} style={{ display: 'inline-flex', alignItems: 'center', gap: 5, padding: '4px 10px', borderRadius: 999, background: '#FFF5D6', border: '1px solid #E5B94C', fontSize: 12, fontWeight: 700 }}>
                          <SystemIcon name="badge" className="avatar-ui-icon-xs" /> {a.title}
                        </span>
                      ))}
                    </div>
                  )}
                  {txLoading ? (
                    <p className="student-list-empty">Đang tải lịch sử giao dịch...</p>
                  ) : txList.length ? (
                    <div style={{ display: 'grid', gap: 6 }}>
                      {txList.map((tx) => (
                        <div key={tx.id} style={{ display: 'flex', justifyContent: 'space-between', gap: 12, padding: '8px 12px', borderRadius: 10, background: '#F8FAFD', fontSize: 13 }}>
                          <div>
                            <strong>{tx.description || tx.rule_key}</strong>
                            <small style={{ display: 'block', color: '#78889C' }}>{new Date(tx.created_at).toLocaleString('vi-VN')}</small>
                          </div>
                          <div style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                            <strong style={{ color: tx.amount >= 0 ? '#1E8A52' : '#C94444' }}>
                              {tx.amount >= 0 ? `+${tx.amount}` : tx.amount} xu
                            </strong>
                            <small style={{ display: 'block', color: '#78889C' }}>Còn {tx.balance_after} xu</small>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="student-list-empty">Học sinh này chưa có giao dịch Learning Coins nào.</p>
                  )}
                </section>
              )}
            </React.Fragment>
          ))}
        </div>
      ) : (
        <p className="student-list-empty">Lớp này chưa có học sinh.</p>
      )}
    </section>
  );
}
