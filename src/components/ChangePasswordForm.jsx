import React, { useState } from 'react';
import { friendlyErrorMessage } from '../services/errorMessages.js';
import { hasPasswordLogin, validatePasswordChange } from '../services/passwordChange.js';

export default function ChangePasswordForm({ api, user, className = 'account-card change-password-card' }) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState({ text: '', ok: false });

  if (!hasPasswordLogin(user)) {
    return <section className={className}>
      <h2>Đổi mật khẩu</h2>
      <p>Tài khoản này đăng nhập bằng Google nên không có mật khẩu riêng. Bạn đổi mật khẩu trong tài khoản Google của mình.</p>
    </section>;
  }

  const submit = async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const values = Object.fromEntries(new FormData(form));
    const problem = validatePasswordChange(values);
    if (problem) {
      setMessage({ text: problem, ok: false });
      return;
    }
    setBusy(true);
    setMessage({ text: '', ok: false });
    try {
      const data = await api('/api/auth/password', {
        method: 'PUT',
        body: JSON.stringify({ currentPassword: values.currentPassword, newPassword: values.newPassword })
      });
      form.reset();
      setMessage({ text: data.message || 'Đổi mật khẩu thành công.', ok: true });
    } catch (error) {
      setMessage({ text: friendlyErrorMessage(error, 'Không thể đổi mật khẩu.'), ok: false });
    } finally {
      setBusy(false);
    }
  };

  return <section className={className}>
    <h2>Đổi mật khẩu</h2>
    <p>Mật khẩu mới cần ít nhất 6 ký tự và khác mật khẩu hiện tại.</p>
    <form className="profile-form" onSubmit={submit}>
      <label>Mật khẩu hiện tại<input name="currentPassword" type="password" autoComplete="current-password" required /></label>
      <label>Mật khẩu mới<input name="newPassword" type="password" autoComplete="new-password" minLength="6" required /></label>
      <label>Xác nhận mật khẩu mới<input name="confirmPassword" type="password" autoComplete="new-password" minLength="6" required /></label>
      <button className="save-profile" disabled={busy}>{busy ? 'Đang đổi...' : 'Đổi mật khẩu'}</button>
    </form>
    {message.text && <p className={`profile-message${message.ok ? ' success' : ' error'}`} role={message.ok ? 'status' : 'alert'}>{message.text}</p>}
  </section>;
}
