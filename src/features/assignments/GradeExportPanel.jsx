import React, { useEffect, useState } from 'react';
import { authHeaders } from '../../services/api.js';
import { friendlyErrorMessage } from '../../services/errorMessages.js';

function fileNameFrom(disposition, fallback) {
  const encoded = /filename\*=UTF-8''([^;]+)/i.exec(disposition || '');
  if (encoded) {
    try { return decodeURIComponent(encoded[1]); } catch { /* dùng tên dự phòng */ }
  }
  const plain = /filename="([^"]+)"/i.exec(disposition || '');
  return plain ? plain[1] : fallback;
}

export default function GradeExportPanel({ api, classes = [], onMessage }) {
  const [classId, setClassId] = useState(classes[0]?.id || '');
  const [assignmentId, setAssignmentId] = useState('');
  const [assignments, setAssignments] = useState([]);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!classId && classes[0]?.id) setClassId(classes[0].id);
  }, [classId, classes]);

  useEffect(() => {
    api('/api/assignments/mine')
      .then((data) => setAssignments(data.assignments || []))
      .catch((error) => onMessage(`Không thể tải danh sách bài tập: ${friendlyErrorMessage(error)}`));
  }, [api]);

  const classAssignments = assignments.filter((item) => item.published && item.class_id === classId);

  const download = async () => {
    if (!classId) return;
    setBusy(true);
    try {
      const params = new URLSearchParams({ class_id: classId });
      if (assignmentId) params.set('assignment_id', assignmentId);
      const response = await fetch(`/api/submissions/teacher/export?${params}`, { headers: authHeaders() });
      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data.error || 'Không thể xuất file điểm.');
      }
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = fileNameFrom(response.headers.get('Content-Disposition'), 'bang-diem.xlsx');
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      onMessage('Đã xuất file điểm.');
    } catch (error) {
      onMessage(`Không thể xuất file điểm: ${friendlyErrorMessage(error)}`);
    } finally {
      setBusy(false);
    }
  };

  return <div className="grade-export-panel">
    <div><strong>Xuất file điểm (Excel)</strong><small>Thang điểm 10 · gồm học sinh chưa nộp và quá hạn</small></div>
    <select aria-label="Lớp cần xuất điểm" value={classId} onChange={(event) => { setClassId(event.target.value); setAssignmentId(''); }}>
      <option value="">Chọn lớp</option>
      {classes.map((item) => <option value={item.id} key={item.id}>{item.name} · {item.grade}</option>)}
    </select>
    <select aria-label="Bài tập cần xuất điểm" value={assignmentId} onChange={(event) => setAssignmentId(event.target.value)} disabled={!classId}>
      <option value="">Tất cả bài tập ({classAssignments.length})</option>
      {classAssignments.map((item) => <option value={item.id} key={item.id}>{item.title}</option>)}
    </select>
    <button className="teacher-create" type="button" onClick={download} disabled={!classId || busy}>{busy ? 'Đang xuất...' : '⤓ Xuất file điểm'}</button>
  </div>;
}
