import { createServer } from 'node:http';
import { existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { buildRenderProjectArgs } from './ai-video-export-command.mjs';

const projectRoot = fileURLToPath(new URL('../', import.meta.url));
const port = Number(process.env.POLIHUMANOS_EXPORT_PORT || 8787);
const outputRoot = resolve(projectRoot, 'output', 'ai-video-v1');
const maxBodyBytes = 80 * 1024 * 1024;
let rendering = false;

mkdirSync(outputRoot, { recursive: true });

const headers = { 'Access-Control-Allow-Origin': 'http://127.0.0.1:5173', 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type' };
const sendJson = (response, status, payload) => {
  response.writeHead(status, { ...headers, 'Content-Type': 'application/json; charset=utf-8' });
  response.end(JSON.stringify(payload));
};

const readBody = (request) => new Promise((resolveBody, reject) => {
  let size = 0;
  const chunks = [];
  request.on('data', (chunk) => {
    size += chunk.length;
    if (size > maxBodyBytes) {
      reject(new Error('El snapshot supera el límite local de 80 MB.'));
      request.destroy();
      return;
    }
    chunks.push(chunk);
  });
  request.on('end', () => resolveBody(Buffer.concat(chunks).toString('utf8')));
  request.on('error', reject);
});

const renderProject = (project) => new Promise((resolveRender, reject) => {
  const id = `ai-video-${Date.now()}-${randomUUID().slice(0, 8)}`;
  const snapshotPath = join(outputRoot, `${id}.json`);
  const outputPath = join(outputRoot, `${id}.mp4`);
  writeFileSync(snapshotPath, JSON.stringify({ project }), 'utf8');
  const child = spawn(process.execPath, buildRenderProjectArgs(resolve(projectRoot, 'scripts', 'render-project.mjs'), snapshotPath, outputPath), { cwd: projectRoot, stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true });
  let stderr = '';
  child.stderr.on('data', (chunk) => { stderr += String(chunk); });
  child.once('error', (error) => { rmSync(snapshotPath, { force: true }); reject(error); });
  child.once('exit', (code) => {
    rmSync(snapshotPath, { force: true });
    if (code !== 0 || !existsSync(outputPath) || statSync(outputPath).size === 0) {
      reject(new Error(stderr.trim() || `Remotion terminó con código ${code ?? 'desconocido'}.`));
      return;
    }
    resolveRender({ id, fileName: `${id}.mp4`, outputPath, sizeBytes: statSync(outputPath).size });
  });
});

const server = createServer(async (request, response) => {
  if (request.method === 'OPTIONS') { response.writeHead(204, headers); response.end(); return; }
  const url = new URL(request.url ?? '/', `http://${request.headers.host ?? '127.0.0.1'}`);
  if (request.method === 'GET' && url.pathname === '/health') { sendJson(response, 200, { service: 'polihumanos-ai-video-export', port, renderer: 'Remotion' }); return; }
  if (request.method === 'GET' && url.pathname.startsWith('/download/')) {
    const fileName = url.pathname.slice('/download/'.length);
    if (!/^ai-video-[a-zA-Z0-9-]+\.mp4$/.test(fileName)) { sendJson(response, 400, { error: 'Nombre de archivo inválido.' }); return; }
    const filePath = join(outputRoot, fileName);
    if (!existsSync(filePath)) { sendJson(response, 404, { error: 'El MP4 no existe o ya fue retirado.' }); return; }
    response.writeHead(200, { ...headers, 'Content-Type': 'video/mp4', 'Content-Length': statSync(filePath).size, 'Content-Disposition': `attachment; filename="${fileName}"` });
    response.end(readFileSync(filePath));
    return;
  }
  if (request.method === 'POST' && url.pathname === '/render') {
    if (rendering) { sendJson(response, 409, { error: 'Ya hay un render local en curso.' }); return; }
    try {
      const raw = JSON.parse(await readBody(request));
      const project = raw?.project;
      if (!project || typeof project !== 'object' || !Array.isArray(project.scenes) || !project.duration || !project.resolution) { sendJson(response, 400, { error: 'El payload no contiene un proyecto Polihumanos válido.' }); return; }
      rendering = true;
      const result = await renderProject(project);
      sendJson(response, 200, { fileName: result.fileName, sizeBytes: result.sizeBytes, renderer: 'Remotion', downloadUrl: `http://127.0.0.1:${port}/download/${result.fileName}` });
    } catch (error) {
      sendJson(response, 500, { error: error instanceof Error ? error.message : 'El render local terminó con error.' });
    } finally {
      rendering = false;
    }
    return;
  }
  sendJson(response, 404, { error: 'Ruta no encontrada.' });
});

server.listen(port, '127.0.0.1', () => console.log(`AI Video Export: Remotion disponible en http://127.0.0.1:${port}`));
const stop = () => server.close(() => process.exit(0));
process.once('SIGINT', stop);
process.once('SIGTERM', stop);
