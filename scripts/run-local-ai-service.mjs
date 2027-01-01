import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const projectRoot = fileURLToPath(new URL('../', import.meta.url));
const venvPython = resolve(projectRoot, '.venv-ai', 'Scripts', 'python.exe');
const python = existsSync(venvPython) ? venvPython : process.env.POLIHUMANOS_PYTHON || 'python';
const environment = { ...process.env };
delete environment.POLIHUMANOS_ALLOW_MODEL_DOWNLOAD;

if (python === 'python') {
  console.warn('No se encontró .venv-ai; se usará Python del PATH. Ejecuta py -3.12 -m venv .venv-ai para habilitar kokoro-onnx.');
}
console.log(`Local AI Engine: ${python}`);

const child = spawn(python, [resolve(projectRoot, 'scripts', 'local-ai-service.py')], {
  cwd: projectRoot,
  env: environment,
  stdio: 'inherit',
  windowsHide: false,
});

let stopping = false;
const stop = (exitCode = 0) => {
  if (stopping) return;
  stopping = true;
  if (!child.killed) child.kill();
  setTimeout(() => process.exit(exitCode), 150);
};

child.once('error', (error) => {
  console.error(`No se pudo iniciar Local AI Engine: ${error.message}`);
  stop(1);
});
child.once('exit', (code) => stop(code ?? 1));
process.once('SIGINT', () => stop(0));
process.once('SIGTERM', () => stop(0));
