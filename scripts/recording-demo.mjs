import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { spawnSync } from 'node:child_process';
import { analyzeAudioFile } from './audio-analysis.mjs';

const root = process.cwd();
const output = resolve(root, 'output');
const ffmpeg = resolve(root, 'node_modules', '@remotion', 'compositor-win32-x64-msvc', 'ffmpeg.exe');
const ffprobe = resolve(root, 'node_modules', '@remotion', 'compositor-win32-x64-msvc', 'ffprobe.exe');
const source = resolve(output, 'recording-demo-001.webm');
const visualInput = resolve(output, 'hito-c-editor-capas.png');
const projectPath = resolve(output, 'recording-demo-001-project.json');
const renderPath = resolve(output, 'recording-demo-001-remotion.mp4');
const reviewPath = resolve(output, 'recording-demo-001-review.json');

const run = (command, args, label) => {
  const result = spawnSync(command, args, { cwd: root, stdio: 'inherit', shell: false });
  if (result.status !== 0) throw new Error(`${label} falló con código ${result.status ?? 'desconocido'}.`);
};
const probe = (file) => {
  const result = spawnSync(ffprobe, ['-v', 'error', '-show_entries', 'format=duration,size,format_name', '-show_entries', 'stream=codec_name,codec_type,width,height,avg_frame_rate', '-of', 'json', file], { cwd: root, encoding: 'utf8', shell: false });
  if (result.status !== 0) throw new Error(result.stderr || 'FFprobe no pudo leer el demo.');
  return JSON.parse(result.stdout);
};

if (!existsSync(ffmpeg) || !existsSync(ffprobe)) throw new Error('No se encontraron FFmpeg/FFprobe locales de Remotion.');
if (!existsSync(visualInput)) throw new Error('Falta el frame sintético local de revisión; ejecuta primero la evidencia visual del editor.');
mkdirSync(output, { recursive: true });
run(ffmpeg, ['-y', '-loop', '1', '-i', visualInput, '-f', 'lavfi', '-i', 'sine=frequency=440:sample_rate=48000', '-t', '4', '-vf', 'scale=1280:720', '-r', '30', '-c:v', 'libvpx-vp9', '-b:v', '2M', '-c:a', 'libopus', '-b:a', '96k', source], 'generar fuente sintética de grabación');

const base = JSON.parse(readFileSync(resolve(output, 'polihumanos-episode-001.json'), 'utf8'));
const storageKey = 'demo/recording-demo-001.webm';
const assetId = 'recording-demo-001';
const element = { id: 'recording-demo-layer', instanceId: 'recording-demo-instance', kind: 'media', assetId, name: 'Pantalla sintética + cámara PiP', x: 50, y: 50, width: 96, height: 96, scale: 1, rotation: 0, opacity: 1, layer: 1, start: 0, end: 4, mediaRole: 'main', fit: 'cover', sourceStart: 0, sourceEnd: 4, speed: 1, volume: 1, muted: false };
const project = { ...base, schemaVersion: '0.4.0', id: 'recording-demo-001', name: 'BUILDING IN PUBLIC — Recording Demo 001', series: 'Polihumanos Studio', episode: 'Hito D.4', description: 'Demo sintética local de pantalla, cámara PiP, audio y persistencia en Media Vault.', format: 'horizontal', resolution: { width: 1280, height: 720 }, fps: 30, duration: 4, scenes: [{ ...base.scenes[0], id: 'recording-demo-scene', number: 1, title: 'Recording Demo 001', duration: 4, elements: [element], subtitles: [] }], mediaAssets: [{ id: assetId, name: 'Recording Demo 001 · fuente sintética', kind: 'video', mimeType: 'video/webm', storageKey, dataUrl: `media://${storageKey}`, originalFileName: 'recording-demo-001.webm', sizeBytes: readFileSync(source).length, duration: 4, width: 1280, height: 720, fps: 30, orientation: 'landscape', hasAudio: true, status: 'ready', processingState: 'completed', importedAt: new Date().toISOString(), recording: { sessionId: assetId, recordedAt: new Date().toISOString(), composition: 'canvas-pip', screen: true, camera: true, microphone: true, systemAudio: true, width: 1280, height: 720, fps: 30, codec: 'video/webm;codecs=vp9,opus', audioTrackCount: 1, audioPeak: .3 } }], audioAssets: [], audioTracks: [], subtitles: [], teleprompterScripts: [{ id: 'recording-demo-script', name: 'Recording Demo 001 · guion', text: 'Pantalla sintética, cámara PiP y audio local.', classification: 'ready', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() }], recordingScenes: [], exportConfig: { ...base.exportConfig, includeAudio: true }, status: 'editing', updatedAt: new Date().toISOString() };
const projectBundle = { format: 'polihumanos-project', version: 1, origin: 'http://127.0.0.1:5173', exportedAt: new Date().toISOString(), project, files: [{ storageKey, name: 'recording-demo-001.webm', dataUrl: `data:video/webm;base64,${readFileSync(source).toString('base64')}` }] };
writeFileSync(projectPath, JSON.stringify(projectBundle, null, 2));
run(process.execPath, [resolve(root, 'scripts', 'render-project.mjs'), projectPath, renderPath], 'render Remotion del demo de grabación');
const sourceAudioAnalysis = analyzeAudioFile(source, { root });
const remotionAudioAnalysis = analyzeAudioFile(renderPath, { root });
if (!sourceAudioAnalysis.available || sourceAudioAnalysis.silent || !remotionAudioAnalysis.available || remotionAudioAnalysis.silent) throw new Error('El MP4/WebM de evidencia contiene audio, pero sus muestras no son suficientemente audibles.');
const review = { ok: true, demo: project.name, syntheticSources: ['screen:generated-editor-frame', 'camera:PiP-layer', 'microphone:sine'], source: { file: source, bytes: readFileSync(source).length, probe: probe(source), audioAnalysis: sourceAudioAnalysis }, remotion: { file: renderPath, bytes: readFileSync(renderPath).length, probe: probe(renderPath), audioAnalysis: remotionAudioAnalysis }, project: projectPath };
writeFileSync(reviewPath, JSON.stringify(review, null, 2));
console.log(JSON.stringify(review, null, 2));
