const test = require('node:test');
const assert = require('node:assert/strict');
const {
  SERVER_BUSY_MESSAGE, REQUEST_FAILED_MESSAGE, isFriendlyMessage, isNetworkError, publicErrorMessage, sanitizeErrorResponses
} = require('../services/publicError');

const quiet = (fn) => async () => {
  const original = console.error;
  console.error = () => {};
  try { await fn(); } finally { console.error = original; }
};

const loadClient = () => import('../src/services/errorMessages.js');

function fakeResponse(status) {
  const res = { statusCode: status, sent: undefined };
  res.json = (body) => { res.sent = body; return res; };
  res.status = (code) => { res.statusCode = code; return res; };
  return res;
}

function sanitizedBody(status, body) {
  const res = fakeResponse(status);
  sanitizeErrorResponses({ method: 'GET', originalUrl: '/api/test' }, res, () => {});
  res.json(body);
  return res.sent;
}

test('thông báo tiếng Việt viết sẵn được giữ, lỗi kỹ thuật thì không', () => {
  assert.equal(isFriendlyMessage('Không thể tạo bài học.'), true);
  assert.equal(isFriendlyMessage('Quản trị viên cần chạy migration supabase/036_parent_phone_link_requests.sql trước khi đăng nhập.'), true);
  for (const technical of [
    'fetch failed',
    'TypeError: Failed to fetch',
    'NetworkError when attempting to fetch resource.',
    'duplicate key value violates unique constraint "subjects_name_key"',
    'Cannot read properties of undefined (reading \'id\')',
    'Unexpected token < in JSON at position 0',
    'Invalid login credentials',
    'Lỗi: TypeError tại hàm x',
    ''
  ]) {
    assert.equal(isFriendlyMessage(technical), false, technical);
  }
});

test('nhận ra lỗi mạng của undici và trình duyệt', () => {
  assert.equal(isNetworkError(new TypeError('fetch failed')), true);
  assert.equal(isNetworkError(Object.assign(new Error('request error'), { cause: { code: 'ECONNREFUSED' } })), true);
  assert.equal(isNetworkError(new Error('Không thể tạo bài học.')), false);
});

test('publicErrorMessage ẩn "fetch failed" và lỗi Supabase', quiet(() => {
  assert.equal(publicErrorMessage(new TypeError('fetch failed'), 'Không thể tạo bài học.'), SERVER_BUSY_MESSAGE);
  assert.equal(publicErrorMessage(new Error('relation "lessons" does not exist'), 'Không thể tạo bài học.'), 'Không thể tạo bài học.');
  assert.equal(publicErrorMessage(new Error('Lớp học không tồn tại.'), 'Không thể tạo bài học.'), 'Lớp học không tồn tại.');
  assert.equal(publicErrorMessage({}, 'Unable to sign in.'), REQUEST_FAILED_MESSAGE);
  assert.equal(publicErrorMessage(null), REQUEST_FAILED_MESSAGE);
}));

test('publicErrorMessage ghi chi tiết lỗi bị ẩn vào log server', () => {
  const logged = [];
  const original = console.error;
  console.error = (...args) => logged.push(args);
  try {
    publicErrorMessage(new TypeError('fetch failed'), 'Không thể tải.');
    publicErrorMessage(new Error('Lớp học không tồn tại.'), 'Không thể tải.');
  } finally { console.error = original; }
  assert.equal(logged.length, 1);
  assert.match(String(logged[0][1].message), /fetch failed/);
});

test('middleware thay thông báo kỹ thuật và bỏ details/stack/hint', quiet(() => {
  assert.deepEqual(sanitizedBody(500, { error: 'fetch failed', details: 'stack…' }), { error: SERVER_BUSY_MESSAGE });
  assert.deepEqual(sanitizedBody(400, { error: 'TypeError: fetch failed' }), { error: SERVER_BUSY_MESSAGE });
  assert.deepEqual(sanitizedBody(400, { error: 'new row violates row-level security policy', code: '42501', hint: 'x' }), { error: REQUEST_FAILED_MESSAGE, code: '42501' });
  assert.deepEqual(sanitizedBody(403, { error: 'Bạn không có quyền xem bài này.' }), { error: 'Bạn không có quyền xem bài này.' });
  assert.deepEqual(sanitizedBody(503, { error: 'Chưa thể tìm câu trả lời trong tài liệu.', details: 'fetch failed' }), { error: 'Chưa thể tìm câu trả lời trong tài liệu.' });
  assert.deepEqual(sanitizedBody(200, { message: 'fetch failed', details: 1 }), { message: 'fetch failed', details: 1 });
}));

test('client: friendlyErrorMessage đổi lỗi kỹ thuật thành câu tiếng Việt', async () => {
  const { friendlyErrorMessage, NETWORK_ERROR_MESSAGE, SERVER_BUSY_MESSAGE: BUSY, GENERIC_ERROR_MESSAGE } = await loadClient();
  assert.equal(friendlyErrorMessage(new TypeError('Failed to fetch')), NETWORK_ERROR_MESSAGE);
  assert.equal(friendlyErrorMessage(new TypeError('NetworkError when attempting to fetch resource.')), NETWORK_ERROR_MESSAGE);
  assert.equal(friendlyErrorMessage(new TypeError('Load failed')), NETWORK_ERROR_MESSAGE);
  assert.equal(friendlyErrorMessage('fetch failed', 'Không thể tải.', 500), NETWORK_ERROR_MESSAGE);
  assert.equal(friendlyErrorMessage('Internal Server Error', 'Không thể tải.', 500), BUSY);
  assert.equal(friendlyErrorMessage(new Error('Cannot read properties of null'), 'Không thể tải bài học.'), 'Không thể tải bài học.');
  assert.equal(friendlyErrorMessage(new Error('Can\'t find end of central directory')), GENERIC_ERROR_MESSAGE);
  assert.equal(friendlyErrorMessage(new Error('Bài tập đã hết hạn nộp.'), 'Không thể nộp bài.'), 'Bài tập đã hết hạn nộp.');
  assert.equal(friendlyErrorMessage(undefined, 'Không thể nộp bài.'), 'Không thể nộp bài.');
});

test('client: api() không để lộ "Failed to fetch" hay thông báo kỹ thuật từ server', async () => {
  const saved = { fetch: global.fetch, window: global.window, localStorage: global.localStorage, error: console.error };
  global.localStorage = { getItem: () => null };
  global.window = { location: { pathname: '/' }, dispatchEvent: () => {} };
  console.error = () => {};
  try {
    const { api } = await import('../src/services/api.js');
    const { NETWORK_ERROR_MESSAGE, SERVER_BUSY_MESSAGE: BUSY } = await loadClient();

    global.fetch = async () => { throw new TypeError('Failed to fetch'); };
    await assert.rejects(api('/api/x'), (error) => error.message === NETWORK_ERROR_MESSAGE && error.status === 0);

    global.fetch = async () => ({ ok: false, status: 500, json: async () => ({ error: 'fetch failed' }) });
    await assert.rejects(api('/api/x'), (error) => error.message === NETWORK_ERROR_MESSAGE && error.status === 500);

    global.fetch = async () => ({ ok: false, status: 502, json: async () => { throw new SyntaxError('Unexpected token <'); } });
    await assert.rejects(api('/api/x'), (error) => error.message === BUSY);

    global.fetch = async () => ({ ok: false, status: 404, json: async () => ({ error: 'Không tìm thấy bài học.' }) });
    await assert.rejects(api('/api/x'), (error) => error.message === 'Không tìm thấy bài học.' && error.status === 404);

    global.fetch = async () => ({ ok: true, status: 200, json: async () => ({ ok: 1 }) });
    assert.deepEqual(await api('/api/x'), { ok: 1 });
  } finally {
    global.fetch = saved.fetch;
    global.window = saved.window;
    global.localStorage = saved.localStorage;
    console.error = saved.error;
  }
});
