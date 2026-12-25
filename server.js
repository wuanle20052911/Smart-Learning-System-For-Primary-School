require('dotenv').config();

const { spawn } = require('child_process');
const express = require('express');
const path = require('path');
const fs = require('fs');
const { generateQuizHTML, generateQuizTXT } = require('./quiz-generator');
const authRoutes = require('./routes/authRoutes');
const aiRoutes = require('./routes/aiRoutes');
const lessonRoutes = require('./routes/lessonRoutes');
const quizAttemptRoutes = require('./routes/quizAttemptRoutes');
const assignmentRoutes = require('./routes/assignmentRoutes');
const submissionRoutes = require('./routes/submissionRoutes');
const catalogRoutes = require('./routes/catalogRoutes');
const questionBankRoutes = require('./routes/questionBankRoutes');
const adminRoutes = require('./routes/adminRoutes');
const leaderboardRoutes = require('./routes/leaderboardRoutes');
const parentRoutes = require('./routes/parentRoutes');
const messageRoutes = require('./routes/messageRoutes');
const reportCardRoutes = require('./routes/reportCardRoutes');
const learningActivityRoutes = require('./routes/learningActivityRoutes');
const avatarRoutes = require('./routes/avatarRoutes');
const requireAuth = require('./middleware/requireAuth');
const { startEmailAutomationSchedule } = require('./services/emailAutomation');
const { notifyCriticalError } = require('./services/emailNotification');
const { sanitizeErrorResponses, publicErrorMessage } = require('./services/publicError');
const { trackRequestErrors, recordErrorLog } = require('./services/errorLog');
const errorLogController = require('./controllers/errorLogController');

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const OLLAMA_BASE_URL = (process.env.OLLAMA_BASE_URL || 'http://localhost:11434').replace(/\/$/, '');
const DEFAULT_MODEL = 'deepseek-r1:8b';
const OLLAMA_MODEL = process.env.OLLAMA_MODEL || DEFAULT_MODEL;
const TTS_BASE_URL = (process.env.TTS_BASE_URL || 'http://localhost:8000').replace(/\/$/, '');
const TTS_API_KEY = process.env.TTS_API_KEY || '';
let managedTtsProcess = null;

async function startManagedTts() {
  if (process.env.TTS_MANAGED_EXTERNALLY === '1') return;

  let ttsUrl;
  try {
    ttsUrl = new URL(TTS_BASE_URL);
  } catch (error) {
    console.error(`[TTS] Invalid TTS_BASE_URL "${TTS_BASE_URL}": ${error.message}`);
    return;
  }

  if (!['localhost', '127.0.0.1', '[::1]'].includes(ttsUrl.hostname)) {
    console.log(`[TTS] Using external server at ${TTS_BASE_URL}.`);
    return;
  }

  try {
    const response = await fetch(`${TTS_BASE_URL}/health`);
    if (response.ok) {
      console.log(`[TTS] Reusing the existing server at ${TTS_BASE_URL}.`);
      return;
    }
  } catch {
    // The local TTS server is not running yet; start the bundled service below.
  }

  const runner = path.join(__dirname, 'scripts', 'run-tts.js');
  managedTtsProcess = spawn(process.execPath, [runner], {
    cwd: __dirname,
    env: process.env,
    stdio: 'inherit'
  });
  managedTtsProcess.on('error', (error) => {
    console.error(`[TTS] Could not start: ${error.message}`);
  });
  managedTtsProcess.on('exit', (code, signal) => {
    managedTtsProcess = null;
    if (code !== 0 && code !== null) {
      console.error(`[TTS] Exited unexpectedly (${signal || code}).`);
    }
  });
}

function stopManagedTts(signal) {
  if (!managedTtsProcess || managedTtsProcess.exitCode !== null || managedTtsProcess.signalCode !== null) {
    process.exit(signal === 'SIGINT' ? 130 : 0);
    return;
  }

  managedTtsProcess.once('exit', () => process.exit(signal === 'SIGINT' ? 130 : 0));
  managedTtsProcess.kill(signal);
  setTimeout(() => process.exit(signal === 'SIGINT' ? 130 : 0), 5000).unref();
}

process.on('SIGINT', () => stopManagedTts('SIGINT'));
process.on('SIGTERM', () => stopManagedTts('SIGTERM'));

// Tự dò thư mục vi-tts-chatbox (chạy được dù bị lồng 1 hoặc 2 cấp sau khi giải nén zip).
const TTS_DIR = [
  path.join(__dirname, 'vi-tts-chatbox'),
  path.join(__dirname, 'vi-tts-chatbox', 'vi-tts-chatbox')
].find((dir) => fs.existsSync(path.join(dir, 'client', 'vi-tts.js')));

if (!TTS_DIR) {
  console.warn('[TTS] Không tìm thấy vi-tts-chatbox/client/vi-tts.js. Route /vi-tts.js sẽ trả 404.');
}

app.use(trackRequestErrors);
app.use(express.json({ limit: '10mb' }));
app.use(sanitizeErrorResponses);
app.post('/api/error-logs', requireAuth, errorLogController.reportClient);
app.use('/api/auth', authRoutes);
app.use('/api/parents', parentRoutes);
app.use('/api/messages', messageRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api', aiRoutes);
app.get('/api/profile-avatars', async (req, res) => {
  try {
    const avatarDirectory = path.join(__dirname, 'public', 'img', 'avt');
    const files = await fs.promises.readdir(avatarDirectory);
    const avatars = files
      .filter((file) => /\.(png|jpe?g|webp|gif)$/i.test(file))
      .sort()
      .map((file) => `/public/img/avt/${file}`);
    return res.json({ avatars });
  } catch (error) {
    console.error('Could not list profile avatars:', error);
    return res.status(500).json({ error: 'Không thể tải danh sách avatar.' });
  }
});
app.use('/api/lessons', lessonRoutes);
app.use('/api/attempts', quizAttemptRoutes);
app.use('/api/assignments', assignmentRoutes);
app.use('/api/submissions', submissionRoutes);
app.use('/api/report-cards', reportCardRoutes);
app.use('/api/catalog', catalogRoutes);
app.use('/api/questions', questionBankRoutes);
app.use('/api/leaderboard', leaderboardRoutes);
app.use('/api/activities', learningActivityRoutes);
app.use('/api/avatar', avatarRoutes);

async function proxyTts(req, res, suffix) {
  try {
    const headers = {};
    if (TTS_API_KEY) headers.Authorization = `Bearer ${TTS_API_KEY}`;
    if (req.body && Object.keys(req.body).length) {
      headers['Content-Type'] = 'application/json';
    }
    const response = await fetch(`${TTS_BASE_URL}${suffix}`, {
      method: req.method,
      headers,
      body: req.method === 'GET' ? undefined : JSON.stringify(req.body || {})
    });
    res.status(response.status);
    const contentType = response.headers.get('content-type');
    if (contentType) res.setHeader('Content-Type', contentType);
    if (response.headers.get('cache-control')) {
      res.setHeader('Cache-Control', response.headers.get('cache-control'));
    }
    // Chuyển tiếp header của TTS server. X-TTS-Speed-Applied=0 nghĩa là widget phải tự chỉnh tốc độ.
    for (const name of ['x-tts-voice', 'x-tts-speed-applied']) {
      const value = response.headers.get(name);
      if (value) res.setHeader(name, value);
    }
    res.setHeader('Access-Control-Expose-Headers', 'X-TTS-Voice, X-TTS-Speed-Applied');
    const data = Buffer.from(await response.arrayBuffer());
    return res.send(data);
  } catch (error) {
    console.error('TTS proxy error:', error);
    return res.status(502).json({
      error: 'Máy chủ TTS chưa sẵn sàng.',
      detail: `Không kết nối được TTS tại ${TTS_BASE_URL}. Chạy npm run dev, npm run serve hoặc npm start để khởi động cùng project.`
    });
  }
}

app.post('/v1/audio/speech', express.json({ limit: '2mb' }), (req, res) => proxyTts(req, res, '/v1/audio/speech'));
app.post('/v1/audio/speech/chunks', express.json({ limit: '2mb' }), (req, res) => proxyTts(req, res, '/v1/audio/speech/chunks'));
app.get('/v1/voices', (req, res) => proxyTts(req, res, '/v1/voices'));
app.get('/vi-tts.js', (req, res) => {
  if (!TTS_DIR) {
    return res.status(404).send('Không tìm thấy client/vi-tts.js trong thư mục vi-tts-chatbox');
  }
  return res.sendFile(path.join(TTS_DIR, 'client', 'vi-tts.js'));
});
app.get('/tts-demo', (req, res) => {
  if (!TTS_DIR) {
    return res.status(404).send('Không tìm thấy thư mục vi-tts-chatbox');
  }
  return res.sendFile(path.join(TTS_DIR, 'examples', 'demo.html'));
});

app.get('/health', (req, res) => {
  res.json({ ok: true, status: 'healthy', ollama: OLLAMA_BASE_URL, model: OLLAMA_MODEL });
});

// New endpoint to download quiz as file
app.post('/api/download-quiz', requireAuth, (req, res) => {
  const { quiz, format = 'html', filename = 'de-on-tap' } = req.body;

  if (!quiz || !Array.isArray(quiz)) {
    return res.status(400).json({ error: 'Invalid quiz data' });
  }

  try {
    let content, contentType, fileExtension;

    if (format === 'txt') {
      content = generateQuizTXT(quiz);
      contentType = 'text/plain; charset=utf-8';
      fileExtension = '.txt';
    } else {
      content = generateQuizHTML(quiz);
      contentType = 'text/html; charset=utf-8';
      fileExtension = '.html';
    }

    res.setHeader('Content-Type', contentType);
    res.setHeader('Content-Disposition', `attachment; filename="${filename}${fileExtension}"`);
    res.send(content);
  } catch (error) {
    console.error('Download failed:', error);
    res.status(500).json({ error: 'Không thể tạo file tải về. Vui lòng thử lại sau.' });
  }
});

app.use('/public', express.static(path.join(__dirname, 'public')));
app.use(express.static(path.join(__dirname, 'dist')));

app.get('/', (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.sendFile(path.join(__dirname, 'dist', 'index.html'));
});

app.get('/auth', (req, res) => {
  res.redirect('/');
});

app.get('/auth/callback', (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.sendFile(path.join(__dirname, 'dist', 'index.html'));
});

app.get('/learn', (req, res) => {
  res.sendFile(path.join(__dirname, 'dist', 'index.html'));
});

app.get('/meteor-game', (req, res) => {
  res.sendFile(path.join(__dirname, 'dist', 'index.html'));
});

app.get(['/profile', '/history'], (req, res) => {
  res.sendFile(path.join(__dirname, 'dist', 'index.html'));
});

app.get('/teacher', (req, res) => {
  res.sendFile(path.join(__dirname, 'dist', 'index.html'));
});

app.get(['/admin', '/admin/settings', '/admin/audit-logs'], (req, res) => {
  res.sendFile(path.join(__dirname, 'dist', 'index.html'));
});

const SPA_INDEX = path.join(__dirname, 'dist', 'index.html');
const STATIC_ERROR_PAGE = path.join(__dirname, 'public', 'error.html');

function wantsHtml(req) {
  return req.method === 'GET'
    && !req.path.startsWith('/api/')
    && !req.path.startsWith('/v1/')
    && !path.extname(req.path)
    && Boolean(req.accepts('html'))
    && !req.xhr;
}

function sendErrorPage(res, status) {
  res.status(status);
  res.setHeader('Cache-Control', 'no-store');
  // The React app shows the friendly 404 page itself; fall back to the static page if the build is missing.
  const file = status === 404 && fs.existsSync(SPA_INDEX) ? SPA_INDEX : STATIC_ERROR_PAGE;
  return res.sendFile(file, (error) => {
    if (error && !res.headersSent) res.type('text').send(status === 404 ? 'Không tìm thấy trang.' : 'Đã có lỗi xảy ra.');
  });
}

app.get(['/parent', '/competency', '/leaderboard', '/companion'], (req, res) => {
  res.sendFile(SPA_INDEX);
});

app.use((req, res) => {
  if (wantsHtml(req)) return sendErrorPage(res, 404);
  return res.status(404).json({ error: 'Không tìm thấy nội dung yêu cầu.' });
});

// eslint-disable-next-line no-unused-vars
app.use((error, req, res, next) => {
  console.error('Unhandled request error:', error);
  const status = Number(error?.status || error?.statusCode) || 500;
  if (res.headersSent) return undefined;
  if (wantsHtml(req)) return sendErrorPage(res, status >= 500 ? 500 : status);
  return res.status(status).json({ error: status >= 500 ? 'Đã có lỗi xảy ra trên máy chủ.' : publicErrorMessage(error, 'Yêu cầu không hợp lệ.') });
});

app.listen(PORT, () => {
  console.log(`SmartLearning server running at http://localhost:${PORT}`);
  console.log(`Ollama endpoint: ${OLLAMA_BASE_URL}`);
  console.log(`Model: ${OLLAMA_MODEL}`);
  startEmailAutomationSchedule();
  startManagedTts();
});

process.on('unhandledRejection', (reason) => {
  console.error('Unhandled promise rejection:', reason);
  recordErrorLog({ message: 'Lỗi Promise nghiêm trọng chưa được xử lý.', detail: reason });
  notifyCriticalError({
    title: 'Lỗi Promise nghiêm trọng',
    message: 'Ứng dụng phát hiện một promise rejection chưa được xử lý.',
    context: reason?.stack || String(reason)
  }).catch(() => {});
});

process.on('uncaughtException', (error) => {
  console.error('Uncaught exception:', error);
  recordErrorLog({ message: 'Ứng dụng gặp ngoại lệ nghiêm trọng và phải khởi động lại.', detail: error });
  notifyCriticalError({
    title: 'Lỗi nghiêm trọng của ứng dụng',
    message: 'Ứng dụng phát hiện một ngoại lệ chưa được xử lý.',
    context: error?.stack || error?.message || String(error)
  }).finally(() => setTimeout(() => process.exit(1), 1000));
});