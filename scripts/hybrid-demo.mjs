import { copyFileSync, existsSync, mkdirSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';

const root = process.cwd();
const outputDir = resolve(root, 'output');
const mediaDir = resolve(outputDir, 'media-demo');
const sourceInput = resolve(mediaDir, 'polihumanos-media-engine-demo-001.mp4');
const voiceInput = resolve(outputDir, 'episode-001-review', 'voice-04-em_alex.wav');
const sourcePublic = resolve(root, 'public', 'hybrid-demo-source.mp4');
const voicePublic = resolve(root, 'public', 'hybrid-demo-poli.wav');
const projectPath = resolve(outputDir, 'hybrid-demo-001-project.json');
const propsPath = resolve(outputDir, 'hybrid-demo-001-props.json');
const fullOutput = resolve(outputDir, 'hybrid-demo-001-full.mp4');
const cleanOutput = resolve(outputDir, 'hybrid-demo-001-clean.mp4');
const srtOutput = resolve(outputDir, 'hybrid-demo-001.srt');
const stillOutput = resolve(outputDir, 'hybrid-demo-001-frame-180.png');
const ffprobe = resolve(root, 'node_modules', '@remotion', 'compositor-win32-x64-msvc', 'ffprobe.exe');
const ffmpeg = resolve(root, 'node_modules', '@remotion', 'compositor-win32-x64-msvc', 'ffmpeg.exe');
const remotionBin = resolve(root, 'node_modules', '@remotion', 'cli', 'remotion-cli.js');

const run = (command, args, label) => {
  const result = spawnSync(command, args, { cwd: root, stdio: 'inherit', shell: process.platform === 'win32' && command.endsWith('.cmd') });
  if (result.status !== 0) throw new Error(`${label} falló con código ${result.status ?? 'desconocido'}.`);
};

if (!existsSync(sourceInput) || !existsSync(voiceInput)) {
  throw new Error('Faltan los artefactos locales de D.2. Ejecuta npm.cmd run media:demo y verifica Kokoro antes de generar el demo híbrido.');
}
mkdirSync(outputDir, { recursive: true });
mkdirSync(resolve(root, 'public'), { recursive: true });
copyFileSync(sourceInput, sourcePublic);
copyFileSync(voiceInput, voicePublic);

const base = JSON.parse(readFileSync(resolve(outputDir, 'polihumanos-episode-001.json'), 'utf8'));
const imageSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 1100"><defs><linearGradient id="g" x2="1" y2="1"><stop stop-color="#10252f"/><stop offset="1" stop-color="#2563eb"/></linearGradient></defs><rect width="800" height="1100" rx="48" fill="url(#g)"/><rect x="68" y="84" width="664" height="360" rx="20" fill="#0b1016" stroke="#10b981" stroke-width="8"/><path d="M112 380h220V180h-220zM366 380h322V260H366z" fill="#183745"/><path d="M112 500h576M112 560h420M112 620h530M112 680h300" stroke="#eab308" stroke-width="16" stroke-linecap="round" opacity=".8"/><circle cx="400" cy="835" r="110" fill="#10b981" opacity=".22"/><text x="400" y="850" text-anchor="middle" fill="#f8fafc" font-family="sans-serif" font-size="54" font-weight="700">PRECISIÓN</text><text x="400" y="925" text-anchor="middle" fill="#cbd5e1" font-family="monospace" font-size="28">TIMELINE · CAPAS · REMOTION</text></svg>`;
const imageDataUrl = `data:image/svg+xml;base64,${Buffer.from(imageSvg).toString('base64')}`;
const sourceDuration = 6.016;
const makeElement = (partial) => ({ id: partial.id, instanceId: partial.instanceId ?? partial.id, name: partial.name, kind: partial.kind, assetId: partial.assetId, x: partial.x ?? 50, y: partial.y ?? 89, width: partial.width, height: partial.height, scale: partial.scale ?? 1, rotation: partial.rotation ?? 0, opacity: partial.opacity ?? 1, layer: partial.layer ?? 3, start: partial.start ?? 0, end: partial.end ?? 7, text: partial.text, color: partial.color, fontSize: partial.fontSize, align: partial.align, contentType: partial.contentType, boxWidth: partial.boxWidth, boxHeight: partial.boxHeight, padding: partial.padding, lineHeight: partial.lineHeight, stylePreset: partial.stylePreset, entryAnimation: partial.entryAnimation, exitAnimation: partial.exitAnimation, mediaRole: partial.mediaRole, fit: partial.fit, sourceStart: partial.sourceStart, sourceEnd: partial.sourceEnd, speed: partial.speed, volume: partial.volume, muted: partial.muted, proxyQuality: partial.proxyQuality, keyframes: partial.keyframes });
const title = (id, text, y = 22) => makeElement({ id, kind: 'text', name: text, x: 50, y, layer: 8, end: 7, text, color: '#f8fafc', fontSize: 5.1, align: 'center', contentType: 'title', boxWidth: 86, boxHeight: 22, padding: 2, lineHeight: 1.15, stylePreset: 'headline', entryAnimation: 'slide-up' });
const text = (id, textValue, y = 38, color = '#10b981') => makeElement({ id, kind: 'text', name: textValue, x: 50, y, layer: 8, end: 7, text: textValue, color, fontSize: 3.8, align: 'center', contentType: 'education', boxWidth: 88, boxHeight: 20, padding: 2, lineHeight: 1.2, stylePreset: 'caption' });
const scene = (id, number, sceneTitle, setting, elements, subtitles = []) => ({ id, number, title: sceneTitle, setting, duration: 7, camera: 'medium', cameraConfig: { zoom: 1, x: 0, y: 0, motion: 'none', intensity: 0 }, transition: number === 1 || number === 5 ? 'fade' : 'cut', narration: sceneTitle, elements, subtitles });

const project = {
  ...base,
  schemaVersion: '0.4.0', id: 'hybrid-demo-001', name: 'BUILDING IN PUBLIC — Hybrid Demo 001', series: 'Polihumanos Studio', episode: 'Hito D.3', description: 'Demo local no personal del Hybrid Editor: vídeo, capas vectoriales, Poli, keyframes, audio Kokoro y render Remotion.', format: 'vertical', resolution: { width: 1080, height: 1920 }, fps: 30, duration: 35,
  scenes: [
  scene('hybrid-s1', 1, 'Día 1 · vídeo principal', 'newsroom', [makeElement({ id: 'hybrid-video', kind: 'media', assetId: 'hybrid-video', name: 'Vídeo principal local', x: 50, y: 101, width: 92, height: 112, layer: 1, end: 7, mediaRole: 'main', fit: 'cover', sourceStart: 0, sourceEnd: sourceDuration, speed: .85, volume: .2 }), title('hybrid-title-1', 'Día 1 — Construyendo mis propias ideas.', 24)], [{ id: 'hybrid-sub-1', start: .5, end: 6.5, text: 'Día 1 — Construyendo mis propias ideas.' }]),
    scene('hybrid-s2', 2, 'Diseñar con precisión', 'office', [makeElement({ id: 'hybrid-laptop', kind: 'object', assetId: 'laptop', name: 'Interfaz del editor', x: 50, y: 105, scale: 1.25, layer: 3 }), title('hybrid-title-2', 'Ingeniería de software, ciencia de datos e inteligencia artificial.', 24), text('hybrid-copy-2', 'Capas reales · timeline editable · render reproducible', 52)], [{ id: 'hybrid-sub-2', start: .4, end: 6.6, text: 'Ingeniería de software, ciencia de datos e inteligencia artificial.' }]),
    scene('hybrid-s3', 3, 'Poli acompaña la construcción', 'university', [makeElement({ id: 'hybrid-poli', kind: 'character', assetId: 'poli', name: 'Poli Pro', x: 50, y: 128, scale: 1.05, layer: 4, expression: 'happy', motion: 'wave' }), title('hybrid-title-3', 'Poli Pro · guardián del conocimiento', 22), text('hybrid-copy-3', 'La primera voz nace localmente en nuestro computador.', 49)], [{ id: 'hybrid-sub-3', start: .6, end: 6.4, text: 'La primera voz nace localmente en nuestro computador.' }]),
    scene('hybrid-s4', 4, 'Una idea también se anima', 'park', [makeElement({ id: 'hybrid-card', kind: 'media', assetId: 'hybrid-card', name: 'Tarjeta gráfica keyframed', x: 35, y: 92, width: 48, height: 96, layer: 4, end: 7, mediaRole: 'secondary', fit: 'contain', sourceStart: 0, sourceEnd: 1, speed: 1, keyframes: { x: [{ time: 0, value: 30, easing: 'ease-out' }, { time: 7, value: 70, easing: 'ease-in-out' }], y: [{ time: 0, value: 96, easing: 'linear' }, { time: 7, value: 78, easing: 'ease-out' }], scale: [{ time: 0, value: .72, easing: 'ease-out' }, { time: 7, value: 1, easing: 'ease-in-out' }], rotation: [{ time: 0, value: -7, easing: 'ease-out' }, { time: 7, value: 6, easing: 'ease-in-out' }], opacity: [{ time: 0, value: .2, easing: 'linear' }, { time: .8, value: 1, easing: 'ease-out' }] } }), title('hybrid-title-4', 'Gráficos e imágenes, en la misma escena.', 22)], [{ id: 'hybrid-sub-4', start: .5, end: 6.5, text: 'Gráficos e imágenes, en la misma escena.' }]),
    scene('hybrid-s5', 5, 'Cierre', 'street', [makeElement({ id: 'hybrid-poli-mini', kind: 'character', assetId: 'poli-mini', name: 'Poli Mini', x: 50, y: 130, scale: .9, layer: 4, expression: 'happy', motion: 'breathe' }), title('hybrid-title-5', 'No solo estudio tecnología. La construyo.', 26)], [{ id: 'hybrid-sub-5', start: .7, end: 6.3, text: 'No solo estudio tecnología. La construyo.' }]),
  ],
  mediaAssets: [{ id: 'hybrid-video', name: 'Vídeo local generado', kind: 'video', mimeType: 'video/mp4', storageKey: 'demo/hybrid-video.mp4', dataUrl: 'hybrid-demo-source.mp4', originalFileName: 'hybrid-demo-source.mp4', sizeBytes: readFileSync(sourceInput).length, duration: sourceDuration, width: 1080, height: 1920, orientation: 'portrait', status: 'ready', processingState: 'completed', importedAt: new Date().toISOString() }, { id: 'hybrid-card', name: 'Tarjeta de precisión SVG', kind: 'image', mimeType: 'image/svg+xml', storageKey: 'inline/hybrid-card.svg', dataUrl: imageDataUrl, originalFileName: 'hybrid-card.svg', sizeBytes: Buffer.byteLength(imageSvg), width: 800, height: 1100, orientation: 'portrait', status: 'ready', processingState: 'completed', importedAt: new Date().toISOString() }],
  audioAssets: [], audioTracks: [{ id: 'hybrid-voice', name: 'Poli · Kokoro local', type: 'voice', source: 'hybrid-demo-poli.wav', volume: .92, start: 14, end: 20.2, fadeIn: .15, fadeOut: .25, speed: 1, sourceKind: 'generated', characterId: 'poli', instanceId: 'hybrid-poli' }],
  subtitles: [], exportConfig: { format: 'mp4', includeSubtitles: true, includeAudio: true, quality: 'standard', subtitleConfig: { showInPreview: true, burnIn: true, exportSidecar: true, maxLines: 2, fontSize: 3.8, position: 'bottom', style: 'dark-box' } }, status: 'editing', updatedAt: new Date().toISOString(),
};
project.subtitles = project.scenes.flatMap((item, index) => item.subtitles.map((cue) => ({ ...cue, start: cue.start + index * 7, end: cue.end + index * 7 })));

const srtTime = (seconds) => { const ms = Math.round(seconds * 1000); const hours = Math.floor(ms / 3600000); const minutes = Math.floor((ms % 3600000) / 60000); const secs = Math.floor((ms % 60000) / 1000); return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(secs).padStart(2, '0')},${String(ms % 1000).padStart(3, '0')}`; };
writeFileSync(projectPath, JSON.stringify(project, null, 2));
writeFileSync(propsPath, JSON.stringify({ project, showSubtitles: true }, null, 2));
writeFileSync(srtOutput, project.subtitles.map((cue, index) => `${index + 1}\n${srtTime(cue.start)} --> ${srtTime(cue.end)}\n${cue.text}\n`).join('\n'), 'utf8');

try {
  run(process.execPath, [remotionBin, 'render', resolve(root, 'src', 'video', 'Root.tsx'), 'PolihumanosComposition', fullOutput, `--props=${propsPath}`], 'render full híbrido');
  run(process.execPath, [remotionBin, 'render', resolve(root, 'src', 'video', 'Root.tsx'), 'PolihumanosClean', cleanOutput, `--props=${propsPath}`], 'render clean híbrido');
  run(ffmpeg, ['-y', '-ss', '6', '-i', fullOutput, '-frames:v', '1', '-q:v', '2', stillOutput], 'extraer frame de revisión');
} finally {
  if (existsSync(sourcePublic)) unlinkSync(sourcePublic);
  if (existsSync(voicePublic)) unlinkSync(voicePublic);
}

const probe = (file) => { const result = spawnSync(ffprobe, ['-v', 'error', '-show_entries', 'format=duration,size', '-show_entries', 'stream=codec_name,width,height,codec_type', '-of', 'json', file], { encoding: 'utf8' }); if (result.status !== 0) throw new Error(result.stderr); return JSON.parse(result.stdout); };
const report = { ok: true, project: projectPath, srt: srtOutput, full: { file: fullOutput, bytes: readFileSync(fullOutput).length, probe: probe(fullOutput) }, clean: { file: cleanOutput, bytes: readFileSync(cleanOutput).length, probe: probe(cleanOutput) }, still: { file: stillOutput, bytes: readFileSync(stillOutput).length } };
writeFileSync(resolve(outputDir, 'hybrid-demo-001-review.json'), JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));
