const alertFields = 'id,teacher_id,student_id,risk_level,risk_score,reason,indicators,status,first_seen_at,last_seen_at,resolved_at,created_at';

function alertPayload(student) {
  return {
    risk_level: student.risk,
    risk_score: student.averageScore,
    reason: student.reasons.join(' '),
    indicators: {
      attempts: student.attempts,
      averageScore: student.averageScore,
      accuracyRate: student.accuracyRate,
      overdueAssignments: student.overdueAssignments,
      missedOverdueAssignments: student.missedOverdueAssignments
    },
    last_seen_at: new Date().toISOString()
  };
}

// Cập nhật nhiều cảnh báo đang mở trong một lần gọi: upsert theo id chỉ ghi đè các cột
// được gửi lên, nên không đụng tới status của cảnh báo vừa bị đóng ở request khác.
async function updateActiveAlerts(client, rows) {
  if (!rows.length) return;
  const { error } = await client.from('risk_alerts').upsert(rows, { onConflict: 'id' });
  if (error) throw error;
}

async function insertNewAlerts(client, teacherId, newRows) {
  if (!newRows.length) return;
  const { error } = await client.from('risk_alerts').insert(newRows);
  if (!error) return;
  if (error.code !== '23505') throw error;

  // Một request khác vừa mở cảnh báo cho vài học sinh trong lô (insert cả lô bị hủy):
  // cập nhật những cảnh báo đã có, rồi thêm phần còn lại.
  const { data: concurrent, error: concurrentError } = await client.from('risk_alerts')
    .select('id,student_id')
    .eq('teacher_id', teacherId)
    .eq('status', 'active')
    .in('student_id', newRows.map((row) => row.student_id));
  if (concurrentError) throw concurrentError;
  const concurrentByStudent = new Map((concurrent || []).map((alert) => [alert.student_id, alert.id]));
  await updateActiveAlerts(client, newRows
    .filter((row) => concurrentByStudent.has(row.student_id))
    .map((row) => ({ id: concurrentByStudent.get(row.student_id), ...row })));
  const remaining = newRows.filter((row) => !concurrentByStudent.has(row.student_id));
  if (remaining.length) {
    const { error: retryError } = await client.from('risk_alerts').insert(remaining);
    if (retryError) throw retryError;
  }
}

async function resolveAlerts(client, ids, now) {
  if (!ids.length) return;
  const { error } = await client.from('risk_alerts')
    .update({ status: 'resolved', resolved_at: now, last_seen_at: now })
    .in('id', ids)
    .eq('status', 'active');
  if (error) throw error;
}

async function syncTeacherRiskAlerts(client, teacherId, students) {
  const { data: existing, error: listError } = await client.from('risk_alerts')
    .select(alertFields)
    .eq('teacher_id', teacherId)
    .eq('status', 'active');
  if (listError) throw listError;

  const activeByStudent = new Map((existing || []).map((alert) => [alert.student_id, alert]));
  const now = new Date().toISOString();
  const updates = [];
  const inserts = [];
  const resolvedIds = [];

  for (const student of students) {
    if (!student.enoughData) continue;
    const activeAlert = activeByStudent.get(student.student_id);
    const isAtRisk = student.risk === 'Cao' || student.risk === 'Theo dõi';
    const row = { teacher_id: teacherId, student_id: student.student_id };

    if (isAtRisk) {
      const payload = alertPayload(student);
      if (activeAlert) updates.push({ id: activeAlert.id, ...row, ...payload });
      else inserts.push({ ...row, ...payload });
    } else if (activeAlert) {
      resolvedIds.push(activeAlert.id);
    }
  }

  // Ba nhóm ghi chạm vào các học sinh khác nhau nên chạy song song được.
  await Promise.all([
    updateActiveAlerts(client, updates),
    insertNewAlerts(client, teacherId, inserts),
    resolveAlerts(client, resolvedIds, now)
  ]);

  const { data: activeAlerts, error: activeError } = await client.from('risk_alerts')
    .select(alertFields)
    .eq('teacher_id', teacherId)
    .eq('status', 'active')
    .order('last_seen_at', { ascending: false });
  if (activeError) throw activeError;

  const { data: recentResolvedAlerts, error: historyError } = await client.from('risk_alerts')
    .select(alertFields)
    .eq('teacher_id', teacherId)
    .eq('status', 'resolved')
    .order('resolved_at', { ascending: false })
    .limit(20);
  if (historyError) throw historyError;

  return { activeAlerts: activeAlerts || [], recentResolvedAlerts: recentResolvedAlerts || [] };
}

module.exports = { syncTeacherRiskAlerts };
