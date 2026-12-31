import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const projectRoot = fileURLToPath(new URL('../', import.meta.url));
const venvPython = resolve(projectRoot, '.venv-ai', 'Scripts', 'python.exe');
const python = existsSync(venvPython) ? venvPython : process.env.POLIHUMANOS_PYTHON || 'python';
const webPort = Number(process.env.POLIHUMANOS_WEB_PORT || 5173);
const exportPort = Number(process.env.POLIHUMANOS_EXPORT_PORT || 8787);
const viteEntry = resolve(projectRoot, 'node_modules', 'vite', 'bin', 'vite.js');
const exportEntry = resolve(projectRoot, 'scripts', 'ai-video-export-server.mjs');
const environment = { ...process.env };
environment.POLIHUMANOS_AUDIO_CACHE_DIR ??= resolve(projectRoot, 'output', 'ai-audio-cache');
delete environment.POLIHUMANOS_ALLOW_MODEL_DOWNLOAD;

const isOnline = async (url) => {
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(700) });
    return response.ok;
  } catch {
    return false;
  }
};

const children = [];
let stopping = false;
let keepAliveTimer;

const terminate = (child) => {
  if (!child || child.killed || child.exitCode !== null) return;
  if (process.platform === 'win32' && child.pid) {
    spawn('taskkill', ['/pid', String(child.pid), '/t', '/f'], { stdio: 'ignore', windowsHide: true });
  } else {
    child.kill('SIGTERM');
  }
};

const shutdown = (exitCode = 0) => {
  if (stopping) return;
  stopping = true;
  if (keepAliveTimer) clearInterval(keepAliveTimer);
  children.forEach(terminate);
  setTimeout(() => process.exit(exitCode), 250);
};

const launch = (command, args, label) => {
  console.log(`${label}: iniciando ${command} ${args.join(' ')}`);
  const child = spawn(command, args, { cwd: projectRoot, env: environment, stdio: 'inherit', windowsHide: false, shell: false });
  children.push(child);
  child.once('error', (error) => {
    console.error(`${label}: ${error.message}`);
    shutdown(1);
  });
  child.once('exit', (code) => {
    if (!stopping) shutdown(code ?? 1);
  });
  return child;
};

process.once('SIGINT', () => shutdown(0));
process.once('SIGTERM', () => shutdown(0));

console.log(`Polihumanos Studio: Python IA ${python}`);
if (await isOnline('http://127.0.0.1:8765/health')) {
  console.log('Local AI Engine: ya estaba disponible en 127.0.0.1:8765.');
} else {
  launch(python, [resolve(projectRoot, 'scripts', 'local-ai-service.py')], 'Local AI Engine');
  await new Promise((resolveDelay) => setTimeout(resolveDelay, 650));
}

if (await isOnline(`http://127.0.0.1:${exportPort}/health`)) {
  console.log(`AI Video Export: ya estaba disponible en 127.0.0.1:${exportPort}.`);
} else {
  launch(process.execPath, [exportEntry], 'AI Video Export');
  await new Promise((resolveDelay) => setTimeout(resolveDelay, 250));
}

const webUrl = `http://127.0.0.1:${webPort}/`;
if (await isOnline(webUrl)) {
  console.log(`Vite: ya estaba disponible en ${webUrl}`);
} else {
  launch(process.execPath, [viteEntry, '--host', '127.0.0.1', '--port', String(webPort)], 'Vite');
}

console.log('Studio activo. Ctrl+C detiene los procesos iniciados por este comando.');
keepAliveTimer = setInterval(() => {}, 60_000);
await new Promise(() => {});
