import React, { useEffect, useState } from 'react';
import SystemIcon from '../../components/SystemIcon.jsx';
import { friendlyErrorMessage } from '../../services/errorMessages.js';

const emptyForm = { name: '', description: '' };

export default function AdminSubjectManagement({ api, onError }) {
  const [subjects, setSubjects] = useState([]);
  const [editing, setEditing] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const result = await api('/api/catalog/subjects');
      setSubjects(result.subjects || []);
    } catch (loadError) {
      setError(friendlyErrorMessage(loadError, 'Không thể tải môn học.'));
      onError?.('Không thể tải môn học', friendlyErrorMessage(loadError));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const save = async (event) => {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const input = {
      name: String(formData.get('name') || '').trim(),
      description: String(formData.get('description') || '').trim()
    };
    setSaving(true);
    setError('');
    try {
      if (editing) {
        const result = await api(`/api/catalog/management/subjects/${encodeURIComponent(editing.id)}`, {
          method: 'PUT',
          body: JSON.stringify(input)
        });
        setSubjects((items) => items.map((item) => item.id === editing.id ? result.subject : item));
      } else {
        const result = await api('/api/catalog/management/subjects', {
          method: 'POST',
          body: JSON.stringify(input)
        });
        setSubjects((items) => [...items, result.subject].sort((a, b) => a.name.localeCompare(b.name, 'vi')));
      }
      setEditing(null);
    } catch (saveError) {
      setError(friendlyErrorMessage(saveError, 'Không thể lưu môn học.'));
      onError?.('Không thể lưu môn học', friendlyErrorMessage(saveError));
    } finally {
      setSaving(false);
    }
  };

  const remove = async (subject) => {
    if (!window.confirm(`Xóa môn "${subject.name}"? Các chủ đề và kỹ năng thuộc môn này cũng sẽ bị xóa.`)) return;
    setError('');
    try {
      await api(`/api/catalog/management/subjects/${encodeURIComponent(subject.id)}`, { method: 'DELETE' });
      setSubjects((items) => items.filter((item) => item.id !== subject.id));
      if (editing?.id === subject.id) setEditing(null);
    } catch (removeError) {
      setError(friendlyErrorMessage(removeError, 'Không thể xóa môn học.'));
      onError?.('Không thể xóa môn học', friendlyErrorMessage(removeError));
    }
  };

  return <section className="dashboard-card admin-subject-card" id="admin-subjects">
    <div className="card-heading admin-subject-heading">
      <div className="admin-subject-title"><span aria-hidden="true"><SystemIcon name="library" className="ui-icon-lg" /></span><div><h2>Quản lý môn học</h2><small>Thêm, chỉnh sửa hoặc xóa môn học trong danh mục</small></div></div>
      <button className="secondary-action" type="button" onClick={load} disabled={loading}><span aria-hidden="true">↻</span>Làm mới</button>
    </div>
    {error && <p className="message error" role="alert">{error}</p>}
    <form className="admin-subject-form" onSubmit={save} key={editing?.id || 'new-subject'}>
      <label>Tên môn học<input name="name" placeholder="Ví dụ: Toán, Tiếng Việt..." required maxLength="120" defaultValue={editing?.name || emptyForm.name} /></label>
      <label>Mô tả<input name="description" placeholder="Mô tả ngắn về môn học" maxLength="1000" defaultValue={editing?.description || emptyForm.description} /></label>
      <div>
        <button className="primary" type="submit" disabled={saving}><span aria-hidden="true">{saving ? '…' : editing ? '✓' : '⊕'}</span>{saving ? 'Đang lưu...' : editing ? 'Lưu môn học' : 'Thêm môn học'}</button>
        {editing && <button className="secondary-action" type="button" onClick={() => setEditing(null)}>Hủy sửa</button>}
      </div>
    </form>
    {loading ? <p>Đang tải môn học...</p> : subjects.length ? <div className="managed-classes admin-subject-list">
      {subjects.map((subject, index) => <article className="managed-class-row admin-subject-row" key={subject.id}>
        <span className={`admin-subject-icon subject-tone-${index % 4}`} aria-hidden="true"><SystemIcon name={['quiz', 'lesson', 'analytics', 'star'][index % 4]} className="ui-icon-md" /></span>
        <div className="admin-subject-details"><strong>{subject.name}</strong><small>{subject.description || 'Chưa có mô tả'}</small></div>
        <div className="admin-subject-actions">
          <button className="secondary-action admin-icon-label" type="button" onClick={() => setEditing(subject)}><SystemIcon name="edit" />Sửa</button>
          <button className="remove-class-member admin-icon-label" type="button" onClick={() => remove(subject)}><SystemIcon name="delete" />Xóa</button>
        </div>
      </article>)}
    </div> : <p>Chưa có môn học nào.</p>}
  </section>;
}
