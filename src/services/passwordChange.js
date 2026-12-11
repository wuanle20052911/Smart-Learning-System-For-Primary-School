// Tài khoản chỉ đăng nhập bằng Google không có mật khẩu trong hệ thống nên không đổi được ở đây.
export function hasPasswordLogin(user) {
  const providers = user?.app_metadata?.providers;
  if (!Array.isArray(providers) || !providers.length) return true;
  return providers.includes('email');
}

// Kiểm tra trước khi gửi để báo lỗi ngay, không cần chờ server.
export function validatePasswordChange({ currentPassword, newPassword, confirmPassword }) {
  if (!currentPassword) return 'Vui lòng nhập mật khẩu hiện tại.';
  if (String(newPassword || '').length < 6) return 'Mật khẩu mới cần ít nhất 6 ký tự.';
  if (newPassword === currentPassword) return 'Mật khẩu mới phải khác mật khẩu hiện tại.';
  if (newPassword !== confirmPassword) return 'Mật khẩu xác nhận chưa khớp.';
  return '';
}

// Mật khẩu tạm gợi ý cho admin khi đặt lại; bỏ các ký tự dễ nhầm (0/O, 1/l/I).
const TEMP_PASSWORD_CHARS = 'abcdefghjkmnpqrstuvwxyz23456789';

export function generateTemporaryPassword(length = 8) {
  const bytes = new Uint8Array(length);
  globalThis.crypto.getRandomValues(bytes);
  return Array.from(bytes, (byte) => TEMP_PASSWORD_CHARS[byte % TEMP_PASSWORD_CHARS.length]).join('');
}
