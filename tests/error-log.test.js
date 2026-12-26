const test = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const {
  MAX_PER_MINUTE, buildEntry, recordErrorLog, trackRequestErrors, setErrorLogWriter
} = require('../services/errorLog');
const { publicErrorMessage, sanitizeErrorResponses, SERVER_BUSY_MESSAGE } = require('../services/publicError');
const errorLogModel = require('../models/errorLogModel');
const errorLogController = require('../controllers/errorLogController');

const silenced = async (fn) => {
  const original = console.error;
  console.error = () => {};
  try { return await fn(); } finally { console.error = original; }
};

function fakeResponse() {
  const res = { statusCode: 200, body: undefined, headers: {} };
  res.status = (code) => { res.statusCode = code; return res; };
  res.json = (body) => { res.body = body; return res; };
  res.set = (key, value) => { res.headers[key] = value; return res; };
  return res;
}

async function withApp(register, run) {
  const app = express();
  app.use(trackRequestErrors);
  app.use(express.json());
  app.use(sanitizeErrorResponses);
  app.use((req, res, next) => {
    req.user = { id: '11111111-1111-4111-8111-111111111111' };
    req.profile = { full_name: 'Nguyễn An', email: 'an@example.com', role: 'student' };
    next();
  });
  register(app);
  const server = app.listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  try {
    return await run(`http://127.0.0.1:${server.address().port}`);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
}

// Chờ sự kiện "finish" của response chạy xong việc ghi nhật ký.
const settle = () => new Promise((resolve) => setTimeout(resolve, 20));

test('buildEntry cắt độ dài, bỏ query string và giữ thông tin người dùng', () => {
  const entry = buildEntry({
    status: 503,
    method: 'GET',
    path: '/api/lessons?token=secret',
    user: { id: 'u1' },
    profile: { full_name: 'Cô Hoa', email: 'hoa@example.com', role: 'teacher' },
    message: 'Hệ thống đang bận, vui lòng thử lại sau.',
    detail: new TypeError('fetch failed')
  });
  assert.equal(entry.path, '/api/lessons');
  assert.equal(entry.user_id, 'u1');
  assert.equal(entry.user_role, 'teacher');
  assert.equal(entry.source, 'server');
  assert.match(entry.detail, /TypeError: fetch failed/);
  assert.equal(buildEntry({ detail: 'x'.repeat(10000) }).detail.length, 4000);
  assert.equal(buildEntry({ source: 'hack' }).source, 'server');
});

test('recordErrorLog không ném lỗi khi ghi thất bại và giới hạn số bản ghi mỗi phút', async () => {
  setErrorLogWriter(async () => { throw new Error('Supabase down'); });
  assert.equal(await silenced(() => recordErrorLog({ message: 'x' })), false);

  const written = [];
  setErrorLogWriter(async (entry) => { written.push(entry); });
  await silenced(async () => {
    for (let index = 0; index < MAX_PER_MINUTE + 5; index += 1) await recordErrorLog({ message: `lỗi ${index}` });
  });
  assert.equal(written.length, MAX_PER_MINUTE);
});

test('request gặp lỗi kỹ thuật được ghi nhật ký kèm người dùng và chi tiết', async () => {
  const written = [];
  setErrorLogWriter(async (entry) => { written.push(entry); });
  await silenced(() => withApp((app) => {
    app.get('/api/hidden', async (req, res) => {
      await new Promise((resolve) => setImmediate(resolve));
      res.status(503).json({ error: publicErrorMessage(new TypeError('fetch failed'), 'Không thể tải bài học.') });
    });
    app.get('/api/raw', (req, res) => res.status(500).json({ error: 'relation "lessons" does not exist' }));
    app.get('/api/logged', (req, res) => {
      console.error('Could not load threads:', new Error('connect ECONNREFUSED 127.0.0.1:5432'));
      res.status(500).json({ error: 'Không thể tải tin nhắn.' });
    });
    app.get('/api/business', (req, res) => res.status(404).json({ error: 'Không tìm thấy bài học.' }));
    app.post('/api/auth-fail', (req, res) => res.status(401).json({ error: publicErrorMessage(new Error('Invalid login credentials'), 'Email hoặc mật khẩu chưa đúng.') }));
    app.get('/api/ok', (req, res) => res.json({ ok: true }));
  }, async (base) => {
    const hidden = await fetch(`${base}/api/hidden?x=1`).then((response) => response.json());
    assert.equal(hidden.error, SERVER_BUSY_MESSAGE);
    await fetch(`${base}/api/raw`);
    await fetch(`${base}/api/logged`);
    await fetch(`${base}/api/business`);
    await fetch(`${base}/api/auth-fail`, { method: 'POST' });
    await fetch(`${base}/api/ok`);
    await settle();
  }));

  assert.deepEqual(written.map((entry) => entry.path), ['/api/hidden', '/api/raw', '/api/logged']);
  const [hidden, raw, logged] = written;
  assert.equal(hidden.status, 503);
  assert.equal(hidden.message, SERVER_BUSY_MESSAGE);
  assert.match(hidden.detail, /fetch failed/);
  assert.equal(hidden.user_name, 'Nguyễn An');
  assert.equal(hidden.user_role, 'student');
  assert.match(raw.detail, /relation "lessons" does not exist/);
  assert.equal(logged.message, 'Không thể tải tin nhắn.');
  assert.match(logged.detail, /ECONNREFUSED/);
});

test('admin xem nhật ký lỗi: kiểm tra bộ lọc và báo khi thiếu bảng', async () => {
  const original = errorLogModel.list;
  try {
    let received;
    errorLogModel.list = async (options) => { received = options; return [{ id: 1 }]; };
    let res = fakeResponse();
    await errorLogController.list({ query: { limit: '999', source: 'client' } }, res);
    assert.deepEqual(res.body, { logs: [{ id: 1 }] });
    assert.equal(received.limit, 200);

    res = fakeResponse();
    await errorLogController.list({ query: { source: 'other' } }, res);
    assert.equal(res.statusCode, 400);

    res = fakeResponse();
    await errorLogController.list({ query: { from: 'hôm qua' } }, res);
    assert.equal(res.statusCode, 400);

    errorLogModel.list = async () => { throw Object.assign(new Error('missing'), { code: 'ERROR_LOG_TABLE_MISSING' }); };
    res = fakeResponse();
    await errorLogController.list({ query: {} }, res);
    assert.equal(res.statusCode, 503);
    assert.match(res.body.error, /058_app_error_logs\.sql/);
  } finally {
    errorLogModel.list = original;
  }
});

test('giao diện báo màn hình bị sập: ghi nhật ký và giới hạn mỗi người', async () => {
  const written = [];
  setErrorLogWriter(async (entry) => { written.push(entry); });
  const req = {
    user: { id: 'reporter-1' },
    profile: { full_name: 'Phụ huynh A', role: 'parent' },
    body: { message: 'TypeError: x is undefined', detail: 'at Dashboard', page: '/parent' }
  };
  let res = fakeResponse();
  await errorLogController.reportClient({ ...req, body: {} }, res);
  assert.equal(res.statusCode, 400);

  for (let index = 0; index < 12; index += 1) {
    res = fakeResponse();
    await errorLogController.reportClient(req, res);
  }
  assert.equal(res.statusCode, 202);
  assert.equal(res.body.recorded, false);
  assert.equal(written.length, 10);
  assert.equal(written[0].source, 'client');
  assert.equal(written[0].path, '/parent');
  assert.match(written[0].detail, /x is undefined/);
});
