// Ghi lại lỗi người dùng gặp phải để admin tra cứu ở trang Nhật ký.
// Việc ghi không bao giờ được làm hỏng request: lỗi khi ghi chỉ in ra log server.
const { AsyncLocalStorage } = require('async_hooks');
const util = require('util');

const MAX_PER_MINUTE = 60;
const LIMITS = { method: 10, path: 300, message: 500, detail: 4000, name: 200, email: 200, role: 30 };

const requestContext = new AsyncLocalStorage();
let writer = (entry) => require('../models/errorLogModel').create(entry);
let windowStart = 0;
let writtenInWindow = 0;
let droppedInWindow = 0;

const clip = (value, max) => String(value ?? '').slice(0, max);

function describeError(error) {
  if (!error) return '';
  if (typeof error === 'string') return error;
  const parts = [error.stack || `${error.name || 'Error'}: ${error.message || String(error)}`];
  if (error.code) parts.push(`code: ${error.code}`);
  if (error.cause) parts.push(`cause: ${error.cause?.stack || error.cause?.message || error.cause?.code || String(error.cause)}`);
  return parts.join('\n');
}

function allowWrite(now = Date.now()) {
  if (now - windowStart >= 60 * 1000) {
    if (droppedInWindow) console.error(`[Nhật ký lỗi] Đã bỏ qua ${droppedInWindow} lỗi vì vượt giới hạn ${MAX_PER_MINUTE} bản ghi/phút.`);
    windowStart = now;
    writtenInWindow = 0;
    droppedInWindow = 0;
  }
  if (writtenInWindow >= MAX_PER_MINUTE) {
    droppedInWindow += 1;
    return false;
  }
  writtenInWindow += 1;
  return true;
}

function buildEntry({ source = 'server', status, method, path, user, profile, message, detail }) {
  return {
    source: source === 'client' ? 'client' : 'server',
    status: Number.isInteger(status) ? status : null,
    method: clip(method, LIMITS.method),
    path: clip(String(path || '').split('?')[0], LIMITS.path),
    user_id: user?.id || null,
    user_name: clip(profile?.full_name, LIMITS.name),
    user_email: clip(profile?.email || user?.email, LIMITS.email),
    user_role: clip(profile?.role, LIMITS.role),
    message: clip(message, LIMITS.message),
    detail: clip(typeof detail === 'string' ? detail : describeError(detail), LIMITS.detail)
  };
}

async function recordErrorLog(details) {
  if (!allowWrite()) return false;
  try {
    await writer(buildEntry(details));
    return true;
  } catch (error) {
    console.error('[Nhật ký lỗi] Không ghi được lỗi vào Supabase:', error.message || error);
    return false;
  }
}

// Đánh dấu request hiện tại có lỗi kỹ thuật bị ẩn với người dùng (do publicErrorMessage báo về).
function noteHiddenError(error) {
  const store = requestContext.getStore();
  if (store && error) store.hidden = true;
}

// Các dòng console.error trong lúc xử lý request được giữ lại làm "chi tiết kỹ thuật" cho nhật ký.
let consoleHooked = false;
function hookConsoleError() {
  if (consoleHooked) return;
  consoleHooked = true;
  const original = console.error.bind(console);
  console.error = (...args) => {
    const store = requestContext.getStore();
    if (store && store.logs.length < 20) store.logs.push(util.format(...args));
    original(...args);
  };
}

// Gắn ngữ cảnh cho mỗi request; khi phản hồi xong, nếu là lỗi 5xx hoặc có lỗi kỹ thuật bị ẩn thì ghi nhật ký.
function trackRequestErrors(req, res, next) {
  hookConsoleError();
  const store = { hidden: false, logs: [], message: '' };
  res.on('finish', () => {
    if (res.statusCode < 500 && !store.hidden) return;
    recordErrorLog({
      status: res.statusCode,
      method: req.method,
      path: req.originalUrl,
      user: req.user,
      profile: req.profile,
      message: store.message,
      detail: store.logs.join('\n')
    });
  });
  requestContext.run(store, next);
}

function noteResponseMessage(message) {
  const store = requestContext.getStore();
  if (store && typeof message === 'string') store.message = message;
}

function setErrorLogWriter(fn) {
  writer = fn;
  windowStart = 0;
  writtenInWindow = 0;
  droppedInWindow = 0;
}

module.exports = {
  MAX_PER_MINUTE,
  buildEntry,
  describeError,
  recordErrorLog,
  noteHiddenError,
  noteResponseMessage,
  trackRequestErrors,
  setErrorLogWriter
};
