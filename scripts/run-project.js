const { spawn } = require('child_process');
const path = require('path');

const root = path.resolve(__dirname, '..');
const mode = process.argv[2];
if (mode !== 'dev' && mode !== 'production') {
  console.error('Usage: node scripts/run-project.js <dev|production>');
  process.exit(1);
}

const processes = [];
let stopping = false;
let exitCode = 0;

function finishIfStopped() {
  if (stopping && processes.every((entry) => entry.exited)) {
    process.exitCode = exitCode;
  }
}

function stopAll(code) {
  if (stopping) {
    if (code && !exitCode) exitCode = code;
    return;
  }
  stopping = true;
  exitCode = code;
  processes.forEach((entry) => {
    if (!entry.exited && entry.child.pid) entry.child.kill();
  });
  finishIfStopped();
}

function start(label, script, extraEnv = {}) {
  const child = spawn(process.execPath, [script], {
    cwd: root,
    env: { ...process.env, ...extraEnv },
    stdio: 'inherit'
  });
  const entry = { child, exited: false };
  processes.push(entry);

  child.on('error', (error) => {
    if (entry.exited) return;
    entry.exited = true;
    console.error(`[${label}] Could not start: ${error.message}`);
    stopAll(1);
    finishIfStopped();
  });

  child.on('exit', (code, signal) => {
    if (entry.exited) return;
    entry.exited = true;
    if (!stopping) {
      console.error(`[${label}] Exited unexpectedly (${signal || code}). Stopping the project.`);
      stopAll(code || 1);
    }
    finishIfStopped();
  });
}

async function probe(url, validate) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 1500);
  try {
    const response = await fetch(url, { signal: controller.signal });
    if (!response.ok) return null;
    const health = await response.json();
    return validate(health) ? health : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

process.on('SIGINT', () => stopAll(130));
process.on('SIGTERM', () => stopAll(143));

async function run() {
  const port = Number(process.env.PORT) || 3000;
  const [apiHealth, ttsHealth] = await Promise.all([
    probe(`http://127.0.0.1:${port}/health`, (health) => health.status === 'healthy'),
    probe('http://127.0.0.1:8000/health', (health) => health.ok === true && typeof health.backend === 'string')
  ]);

  console.log(`[project] Starting TTS and API${mode === 'dev' ? ' with Vite' : ''}. Ctrl+C stops services started by this command.`);
  if (apiHealth) {
    console.log(`[API] Reusing the existing server on port ${port}.`);
  } else {
    start('API', path.join(root, 'server.js'), { TTS_MANAGED_EXTERNALLY: '1' });
  }

  if (ttsHealth) {
    console.log(`[TTS] Reusing the existing ${ttsHealth.backend} server on port 8000.`);
  } else {
    start('TTS', path.join(__dirname, 'run-tts.js'));
  }

  if (mode === 'dev') {
    start('Vite', path.join(root, 'node_modules', 'vite', 'bin', 'vite.js'));
  }
}

run().catch((error) => {
  console.error('[project] Startup failed:', error);
  stopAll(1);
});
