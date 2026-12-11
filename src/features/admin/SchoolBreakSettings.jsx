import React, { useEffect, useState } from 'react';
import { friendlyErrorMessage } from '../../services/errorMessages.js';

const emptyBreak = () => ({ key: `new-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, name: '', start: '', end: '' });

function formatDay(value) {
  if (!value) return '';
  const [year, month, day] = value.split('-');
  return `${Number(day)}/${Number(month)}/${year}`;
}

function vietnamToday() {
  return new Date(Date.now() + 7 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

// Lịch nghỉ của trường: trong các ngày này hệ thống không cảnh báo học sinh "nghỉ học"
// và không so sánh thời gian học giữa các tuần.
export default function SchoolBreakSettings({ api }) {
  const [breaks, setBreaks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [message, setMessage] = useState({ text: '', error: false });

  useEffect(() => {
    let active = true;
    api('/api/admin/school-breaks')
      .then((data) => { if (active) setBreaks(data.breaks.map((item, index) => ({ ...item, key: `saved-${index}` }))); })
      .catch((error) => { if (active) setMessage({ text: friendlyErrorMessage(error, 'Không thể tải lịch nghỉ.'), error: true }); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [api]);

  const edit = (key, field, value) => {
    setBreaks((current) => current.map((item) => (item.key === key ? { ...item, [field]: value } : item)));
    setDirty(true);
    setMessage({ text: '', error: false });
  };
  const add = () => { setBreaks((current) => [...current, emptyBreak()]); setDirty(true); };
  const remove = (key) => { setBreaks((current) => current.filter((item) => item.key !== key)); setDirty(true); };

  const save = async (event) => {
    event.preventDefault();
    setSaving(true);
    setMessage({ text: '', error: false });
    try {
      const data = await api('/api/admin/school-breaks', {
        method: 'PUT',
        body: JSON.stringify({ breaks: breaks.map(({ name, start, end }) => ({ name, start, end })) })
      });
      setBreaks(data.breaks.map((item, index) => ({ ...item, key: `saved-${index}` })));
      setDirty(false);
      setMessage({ text: data.message || 'Đã lưu lịch nghỉ.', error: false });
    } catch (error) {
      setMessage({ text: friendlyErrorMessage(error, 'Không thể lưu lịch nghỉ.'), error: true });
    } finally {
      setSaving(false);
    }
  };

  const today = vietnamToday();
  const current = breaks.find((item) => item.start && item.end && item.start <= today && today <= item.end && !dirty);

  return <section className="dashboard-card admin-settings-card" id="admin-school-breaks">
    <div className="card-heading"><div>
      <h2>Lịch nghỉ của trường</h2>
      <small>Trong các kỳ nghỉ, hệ thống không cảnh báo học sinh "nghỉ học" và không gửi email cảnh báo đó cho phụ huynh.</small>
    </div></div>
    {current && <p className="school-break-current" role="status">Đang trong kỳ nghỉ: <b>{current.name}</b> ({formatDay(current.start)} – {formatDay(current.end)})</p>}
    {loading ? <p className="school-break-empty">Đang tải lịch nghỉ...</p> : <form className="school-break-form" onSubmit={save}>
      {breaks.length === 0 && <p className="school-break-empty">Chưa có kỳ nghỉ nào. Thêm Tết, nghỉ hè hoặc các đợt nghỉ lễ của trường.</p>}
      {breaks.map((item, index) => <div className="school-break-row" key={item.key}>
        <label>Tên kỳ nghỉ<input value={item.name} maxLength={80} required placeholder="Ví dụ: Nghỉ Tết Nguyên đán" onChange={(event) => edit(item.key, 'name', event.target.value)} /></label>
        <label>Từ ngày<input type="date" value={item.start} required onChange={(event) => edit(item.key, 'start', event.target.value)} /></label>
        <label>Đến hết ngày<input type="date" value={item.end} min={item.start || undefined} required onChange={(event) => edit(item.key, 'end', event.target.value)} /></label>
        <button type="button" className="school-break-remove" aria-label={`Xoá kỳ nghỉ ${item.name || index + 1}`} onClick={() => remove(item.key)}>Xoá</button>
      </div>)}
      <div className="school-break-actions">
        <button type="button" onClick={add} disabled={breaks.length >= 30}>+ Thêm kỳ nghỉ</button>
        <button className="primary" type="submit" disabled={saving || !dirty}>{saving ? 'Đang lưu...' : 'Lưu lịch nghỉ'}</button>
      </div>
    </form>}
    {message.text && <p className={message.error ? 'ai-usage-error' : 'admin-password-success'} role="status">{message.text}</p>}
  </section>;
}
