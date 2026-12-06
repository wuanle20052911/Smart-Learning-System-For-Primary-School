const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

const serverDirectory = path.resolve(__dirname, '..', 'vi-tts-chatbox', 'vi-tts-chatbox', 'server');
const pythonPath = process.platform === 'win32'
  ? path.join(serverDirectory, '.venv', 'Scripts', 'python.exe')
  : path.join(serverDirectory, '.venv', 'bin', 'python');

if (!fs.existsSync(pythonPath)) {
  console.error('TTS virtualenv not found. Create it with:');
  console.error('py -3 -m venv vi-tts-chatbox/vi-tts-chatbox/server/.venv');
  process.exit(1);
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
