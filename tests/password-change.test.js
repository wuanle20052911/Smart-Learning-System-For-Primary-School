const test = require('node:test');
const assert = require('node:assert/strict');

const load = () => import('../src/services/passwordChange.js');

test('chỉ ẩn form đổi mật khẩu với tài khoản chỉ đăng nhập bằng Google', async () => {
  const { hasPasswordLogin } = await load();
  assert.equal(hasPasswordLogin({ app_metadata: { providers: ['email'] } }), true);
  assert.equal(hasPasswordLogin({ app_metadata: { providers: ['google', 'email'] } }), true);
  assert.equal(hasPasswordLogin({ app_metadata: { providers: ['google'] } }), false);
  // Phiên cũ không lưu thông tin provider: vẫn cho đổi, server sẽ kiểm tra mật khẩu hiện tại.
  assert.equal(hasPasswordLogin({}), true);
  assert.equal(hasPasswordLogin(undefined), true);
});

test('kiểm tra mật khẩu trước khi gửi lên server', async () => {
  const { validatePasswordChange } = await load();
  const valid = { currentPassword: 'matkhau1', newPassword: 'matkhau2', confirmPassword: 'matkhau2' };
  assert.equal(validatePasswordChange(valid), '');
  assert.equal(validatePasswordChange({ ...valid, currentPassword: '' }), 'Vui lòng nhập mật khẩu hiện tại.');
  assert.equal(validatePasswordChange({ ...valid, newPassword: '12345', confirmPassword: '12345' }), 'Mật khẩu mới cần ít nhất 6 ký tự.');
  assert.equal(validatePasswordChange({ ...valid, newPassword: 'matkhau1', confirmPassword: 'matkhau1' }), 'Mật khẩu mới phải khác mật khẩu hiện tại.');
  assert.equal(validatePasswordChange({ ...valid, confirmPassword: 'matkhau3' }), 'Mật khẩu xác nhận chưa khớp.');
});

test('mật khẩu tạm gợi ý cho admin dễ đọc, không có ký tự dễ nhầm', async () => {
  const { generateTemporaryPassword } = await load();
  const seen = new Set();
  for (let index = 0; index < 20; index += 1) {
    const password = generateTemporaryPassword();
    assert.match(password, /^[abcdefghjkmnpqrstuvwxyz23456789]{8}$/);
    seen.add(password);
  }
  assert.ok(seen.size > 1);
});

