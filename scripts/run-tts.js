const { spawn, spawnSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const serverDirectory = [
  path.join(root, 'vi-tts-chatbox', 'server'),
  path.join(root, 'vi-tts-chatbox', 'vi-tts-chatbox', 'server')
].find((directory) => fs.existsSync(path.join(directory, 'app.py'))
  && fs.existsSync(path.join(directory, 'requirements.txt')));

if (!serverDirectory) {
  console.error('[TTS] Could not find vi-tts-chatbox/server/app.py and requirements.txt.');
  process.exit(1);
}

const virtualenvDirectory = path.join(serverDirectory, '.venv');
const pythonPath = process.platform === 'win32'
  ? path.join(virtualenvDirectory, 'Scripts', 'python.exe')
  : path.join(virtualenvDirectory, 'bin', 'python');

function runSetupCommand(command, args, label) {
  const result = spawnSync(command, args, { cwd: root, stdio: 'inherit' });
  if (result.error || result.status !== 0) {
    console.error(`[TTS] ${label} failed${result.error ? `: ${result.error.message}` : '.'}`);
    process.exit(1);
  }
}

if (!fs.existsSync(pythonPath)) {
  const pythonCommand = process.env.PYTHON || (process.platform === 'win32' ? 'py' : 'python3');
  const pythonArgs = process.platform === 'win32' && !process.env.PYTHON ? ['-3'] : [];
  runSetupCommand(pythonCommand, [...pythonArgs, '-m', 'venv', virtualenvDirectory], 'Creating Python virtual environment');
}

const dependenciesCheck = spawnSync(
  pythonPath,
  ['-c', 'import fastapi, uvicorn, pydantic, gtts, edge_tts'],
  { cwd: serverDirectory, stdio: 'ignore' }
);
if (dependenciesCheck.error || dependenciesCheck.status !== 0) {
  console.log('[TTS] Installing Python dependencies from vi-tts-chatbox/server/requirements.txt...');
  runSetupCommand(pythonPath, ['-m', 'pip', 'install', '-r', path.join(serverDirectory, 'requirements.txt')], 'Installing Python dependencies');
}

const server = spawn(pythonPath, ['-m', 'uvicorn', 'app:app', '--port', '8000'], {
  cwd: serverDirectory,
  env: { ...process.env, TTS_BACKEND: process.env.TTS_BACKEND || 'edge' },
  stdio: 'inherit'
});

server.on('error', (error) => {
  console.error('Could not start TTS server:', error.message);
  process.exitCode = 1;
});

server.on('exit', (code, signal) => {
  process.exitCode = code === null ? (signal ? 1 : 0) : code;
});

function stopServer(signal) {
  if (server.exitCode === null && server.signalCode === null && !server.killed) {
    server.kill(signal);
  }
}

process.on('SIGINT', () => stopServer('SIGINT'));
process.on('SIGTERM', () => stopServer('SIGTERM'));
