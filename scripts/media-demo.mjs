import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = resolve(fileURLToPath(new URL('../', import.meta.url)));
const outputRoot = resolve(root, 'output', 'media-demo');
const demoVideo = resolve(outputRoot, 'polihumanos-media-engine-demo-001.mp4');
const localFixture = resolve(root, 'output', 'polihumanos-audio-smoke.mp4');
const reviewPath = resolve(outputRoot, 'review.json');
const demoProjectPath = resolve(outputRoot, 'polihumanos-multimedia-engine-demo-001.json');
const renderPath = resolve(outputRoot, 'remotion-media-engine-demo-001.mp4');
const publicDemoVideo = resolve(root, 'public', 'media-engine-demo-001.mp4');
const serviceUrl = process.env.POLIHUMANOS_AI_URL || 'http://127.0.0.1:8765';
const ffmpeg = process.env.POLIHUMANOS_FFMPEG_PATH || resolve(root, 'node_modules', '@remotion', 'compositor-win32-x64-msvc', 'ffmpeg.exe');

mkdirSync(outputRoot, { recursive: true });

const run = (command, args, label, input) => {
  const result = spawnSync(command, args, { cwd: root, encoding: 'utf8', shell: false, input, stdio: [input ? 'pipe' : 'ignore', 'pipe', 'pipe'] });
  if (result.status !== 0) throw new Error(`${label} falló (${result.status ?? result.error?.message ?? 'proceso sin estado'}): ${result.stderr || result.stdout || ''}`);
  return result;
};

const sha256 = (buffer) => createHash('sha256').update(buffer).digest('hex');

async function requestJson(path, init = {}) {
  const response = await fetch(`${serviceUrl}${path}`, init);
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(`${path} respondió ${response.status}: ${JSON.stringify(body)}`);
  return body;
}

async function createJob(operation, settings = {}) {
  const bytes = readFileSync(demoVideo);
  return requestJson(`/media/jobs?operation=${encodeURIComponent(operation)}&filename=polihumanos-media-engine-demo-001.mp4&settings=${encodeURIComponent(JSON.stringify(settings))}`, { method: 'POST', headers: { 'Content-Type': 'video/mp4' }, body: new Blob([bytes], { type: 'video/mp4' }) });
}

async function waitForJob(job) {
  let current = job;
  for (let attempt = 0; attempt < 240; attempt += 1) {
    current = await requestJson(`/media/jobs/${job.id}`);
    if (current.state === 'completed') return current;
    if (current.state === 'error' || current.state === 'cancelled') throw new Error(`Job ${job.operation} terminó en ${current.state}: ${current.error || current.message}`);
    await new Promise((resolveDelay) => setTimeout(resolveDelay, 250));
  }
  throw new Error(`Job ${job.operation} superó el tiempo de espera.`);
}

async function downloadArtifact(job) {
  const artifact = job.artifacts[0];
  if (!artifact) throw new Error(`Job ${job.operation} no produjo artefactos.`);
  const response = await fetch(`${serviceUrl}/media/artifacts/${job.id}/${encodeURIComponent(artifact.name)}`);
  if (!response.ok) throw new Error(`No se pudo descargar ${artifact.name}.`);
  const bytes = Buffer.from(await response.arrayBuffer());
  if (!bytes.length || sha256(bytes) !== artifact.sha256) throw new Error(`Integridad inválida para ${artifact.name}.`);
  const target = resolve(outputRoot, `${job.operation}-${artifact.name}`);
  writeFileSync(target, bytes);
  return { ...artifact, path: target, actualSha256: sha256(bytes) };
}

if (!existsSync(demoVideo)) {
  if (!existsSync(localFixture)) throw new Error(`No existe el fixture local ${localFixture}. Ejecuta primero npm.cmd run render:audio-smoke.`);
  run(ffmpeg, ['-y', '-hide_banner', '-loglevel', 'error', '-i', localFixture, '-t', '6', '-c', 'copy', demoVideo], 'preparación del fixture local');
}

const demoBytes = readFileSync(demoVideo);
const diagnostics = await requestJson('/media/diagnostics');
if (diagnostics.state !== 'ready') throw new Error('FFmpeg/FFprobe no están disponibles en el motor local.');
const inspection = await requestJson('/media/inspect?filename=polihumanos-media-engine-demo-001.mp4', { method: 'POST', headers: { 'Content-Type': 'video/mp4' }, body: new Blob([demoBytes], { type: 'video/mp4' }) });
if (inspection.kind !== 'video' || !inspection.duration || inspection.duration < 5 || !inspection.width || !inspection.height || !inspection.hasAudio) throw new Error(`Inspección incompleta del demo: ${JSON.stringify(inspection)}`);

const jobs = [];
for (const [operation, settings] of [['thumbnail', { time: 1, width: 320 }], ['mosaic', { interval: 1 }], ['extract-audio', { format: 'wav' }], ['proxy', { height: 360 }]]) {
  const created = await createJob(operation, settings);
  const completed = await waitForJob(created);
  jobs.push({ operation, job: completed, artifact: await downloadArtifact(completed) });
}

const audioJob = jobs.find((item) => item.operation === 'extract-audio');
const audioBytes = audioJob ? readFileSync(audioJob.artifact.path) : null;
if (!audioBytes?.length) throw new Error('El WAV extraído está vacío.');

const remotionProps = resolve(outputRoot, 'remotion-media-engine-demo-props.json');
mkdirSync(resolve(root, 'public'), { recursive: true });
copyFileSync(demoVideo, publicDemoVideo);
writeFileSync(remotionProps, JSON.stringify({ source: 'media-engine-demo-001.mp4', title: 'POLIHUMANOS MEDIA ENGINE · D.2', durationInSeconds: inspection.duration }, null, 2));
const remotionCli = resolve(root, 'node_modules', '@remotion', 'cli', 'remotion-cli.js');
try {
  run(process.execPath, [remotionCli, 'render', resolve(root, 'src', 'video', 'Root.tsx'), 'MediaEngineDemo', renderPath, '--props', remotionProps], 'render Remotion MediaEngineDemo');
} finally {
  if (existsSync(publicDemoVideo)) unlinkSync(publicDemoVideo);
}
const renderBytes = readFileSync(renderPath);
if (!renderBytes.length) throw new Error('El render Remotion quedó vacío.');

let demoProject = {};
const existingProject = resolve(root, 'output', 'polihumanos-episode-001.json');
if (existsSync(existingProject)) demoProject = JSON.parse(readFileSync(existingProject, 'utf8'));
demoProject.schemaVersion = demoProject.schemaVersion || '0.4.0';
demoProject.id = 'polihumanos-multimedia-engine-demo-001';
demoProject.name = 'Multimedia Engine D.2 · demo local';
demoProject.description = 'Proyecto sintético para validar inspección, thumbnail, proxy, audio y render local.';
demoProject.mediaAssets = [{ id: 'media-demo-001', name: 'polihumanos-media-engine-demo-001', kind: 'video', mimeType: 'video/mp4', storageKey: 'demo-only/output/media-demo/polihumanos-media-engine-demo-001.mp4', originalFileName: 'polihumanos-media-engine-demo-001.mp4', sizeBytes: demoBytes.length, containerFormat: inspection.containerFormat, width: inspection.width, height: inspection.height, duration: inspection.duration, fps: inspection.fps, variableFrameRate: inspection.variableFrameRate, videoCodec: inspection.videoCodec, audioCodec: inspection.audioCodec, bitrate: inspection.bitrate, aspectRatio: inspection.aspectRatio, orientation: inspection.orientation, rotation: inspection.rotation, hasAudio: inspection.hasAudio, sampleRate: inspection.sampleRate, audioChannels: inspection.audioChannels, sha256: inspection.sha256, importedAt: new Date().toISOString(), status: 'ready', processingState: 'completed' }];
demoProject.mediaEngineEvidence = { generatedLocally: true, source: 'fixture local polihumanos-audio-smoke.mp4 preparado por FFmpeg', inspection, jobs: jobs.map((item) => ({ operation: item.operation, state: item.job.state, artifact: item.artifact })), remotionRender: { path: renderPath, sizeBytes: renderBytes.length, sha256: sha256(renderBytes) } };
writeFileSync(demoProjectPath, JSON.stringify(demoProject, null, 2));
writeFileSync(reviewPath, JSON.stringify({ generatedAt: new Date().toISOString(), serviceUrl, diagnostics, source: { path: demoVideo, sizeBytes: demoBytes.length, sha256: sha256(demoBytes) }, inspection, jobs: jobs.map((item) => ({ operation: item.operation, state: item.job.state, progress: item.job.progress, artifact: item.artifact })), extractedAudio: { sizeBytes: audioBytes.length, sha256: sha256(audioBytes), nonEmpty: audioBytes.length > 44 }, remotion: { path: renderPath, sizeBytes: renderBytes.length, nonEmpty: renderBytes.length > 0, sha256: sha256(renderBytes) }, project: demoProjectPath }, null, 2));
console.log(JSON.stringify({ ok: true, source: demoVideo, inspection, jobs: jobs.map((item) => ({ operation: item.operation, state: item.job.state, artifact: item.artifact.name })), extractedAudioBytes: audioBytes.length, remotionBytes: renderBytes.length, reviewPath }, null, 2));
