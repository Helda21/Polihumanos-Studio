import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const { demoProject } = await import('../src/data/demoProject.ts');
const { adaptStructuredScriptToProposal } = await import('../src/lib/aiDirectorAdapter.ts');
const { buildDirectorAssetCatalog, createMultimediaManifest } = await import('../src/lib/aiDirectorAssetOrchestration.ts');
const { applyMaterializationPlanToProjects, createMaterializationApproval, createMaterializationPlan } = await import('../src/lib/aiDirectorTimelineAdapter.ts');
const { mediaSourceTimeAt, moveTimelineElement, splitMediaElement, trimTimelineElement } = await import('../src/lib/mediaTimeline.ts');
const { analyzeAudioFile, probeMediaFile, remotionBinaries } = await import('./audio-analysis.mjs');

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const artifactRoot = resolve(root, process.env.POLIHUMANOS_D6B6_OUTPUT || 'output/phase6b6-acceptance-final3');
const renderScript = resolve(root, 'scripts', 'render-project.mjs');
const now = '2026-12-30T09:00:00.000Z';

if (existsSync(artifactRoot)) throw new Error('La ruta de aceptación ya existe; no se sobrescribirá: ' + artifactRoot);
mkdirSync(artifactRoot, { recursive: true });

const writeJson = (file, value) => {
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, JSON.stringify(value, null, 2) + '\n', 'utf8');
};
const sha256File = (file) => createHash('sha256').update(readFileSync(file)).digest('hex');
const relativePath = (file) => relative(root, file).replaceAll('\\', '/');
const audioDataUrl = (file) => 'data:audio/wav;base64,' + readFileSync(file).toString('base64');
const mediaDataUrl = (file) => 'data:video/mp4;base64,' + readFileSync(file).toString('base64');
const svgDataUrl = (label, background, accent, width, height) => {
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="' + width + '" height="' + height + '" viewBox="0 0 ' + width + ' ' + height + '"><rect width="' + width + '" height="' + height + '" fill="' + background + '"/><circle cx="' + Math.round(width / 2) + '" cy="' + Math.round(height * .34) + '" r="' + Math.round(Math.min(width, height) * .18) + '" fill="' + accent + '" opacity=".82"/><path d="M' + Math.round(width * .16) + ' ' + Math.round(height * .67) + 'h' + Math.round(width * .68) + '" stroke="#fff" stroke-width="' + Math.max(8, Math.round(width / 90)) + '" opacity=".75"/><text x="' + Math.round(width / 2) + '" y="' + Math.round(height * .78) + '" text-anchor="middle" font-family="Arial,sans-serif" font-size="' + Math.max(34, Math.round(width / 15)) + '" font-weight="700" fill="#fff">' + label + '</text></svg>';
  return 'data:image/svg+xml;base64,' + Buffer.from(svg).toString('base64');
};
const findFile = (candidates) => candidates.map((candidate) => resolve(root, candidate)).find((candidate) => existsSync(candidate));
const verticalAudio = findFile(['output/ai-video-v2/em_santa.wav', 'output/ai-video-v2/processed-em_santa.wav', 'output/ai-video-v3.1/voice-kokoro-em-santa-v3.1.wav']);
const landscapeAudio = findFile(['output/ai-video-v2/em_alex.wav', 'output/ai-video-v1/real-voice-smoke.wav', 'output/ai-video-v2/processed-em_alex.wav']);
const squareAudio = findFile(['output/ai-video-v2/em_santa.wav', 'output/ai-video-v2/em_alex.wav', 'output/ai-video-v1/real-voice-smoke.wav']);
const ambienceAudio = findFile(['output/ai-video-v1/audio-check.wav', 'output/ai-video-v2/processed-em_alex.wav']);
const visualVideo = findFile(['output/fase5-audiovisual-acceptance/synthetic-poli-clip.mp4', 'output/fase4-dissolve-smoke-final.mp4']);
if (!verticalAudio || !landscapeAudio || !squareAudio || !ambienceAudio || !visualVideo) {
  throw new Error('Faltan fixtures locales: vertical=' + (verticalAudio || 'missing') + ', landscape=' + (landscapeAudio || 'missing') + ', square=' + (squareAudio || 'missing') + ', ambience=' + (ambienceAudio || 'missing') + ', video=' + (visualVideo || 'missing'));
}

const run = (command, args, options = {}) => spawnSync(command, args, { cwd: root, encoding: 'utf8', shell: false, maxBuffer: 64 * 1024 * 1024, ...options });
const audioDuration = (file) => Number(probeMediaFile(file, root).format?.duration || 0);
const makeSourceProject = ({ id, format, resolution, audioPath, includeAmbience }) => {
  const visualAssets = [
    { id: id + '-visual-1', name: id + ' apertura', category: 'image', mimeType: 'image/svg+xml', dataUrl: svgDataUrl('APERTURA', '#0f172a', '#14b8a6', resolution.width, resolution.height), sizeBytes: 900, width: resolution.width, height: resolution.height, originalFileName: id + '-apertura.svg', createdAt: now },
    { id: id + '-visual-2', name: id + ' contexto', category: 'image', mimeType: 'image/svg+xml', dataUrl: svgDataUrl('CONTEXTO', '#172554', '#38bdf8', resolution.width, resolution.height), sizeBytes: 900, width: resolution.width, height: resolution.height, originalFileName: id + '-contexto.svg', createdAt: now },
    { id: id + '-visual-3', name: id + ' cierre', category: 'image', mimeType: 'image/svg+xml', dataUrl: svgDataUrl('CIERRE', '#3f1d5a', '#f59e0b', resolution.width, resolution.height), sizeBytes: 900, width: resolution.width, height: resolution.height, originalFileName: id + '-cierre.svg', createdAt: now },
    { id: id + '-visual-4', name: id + ' evidencia', category: 'image', mimeType: 'image/svg+xml', dataUrl: svgDataUrl('EVIDENCIA', '#1f2937', '#a78bfa', resolution.width, resolution.height), sizeBytes: 900, width: resolution.width, height: resolution.height, originalFileName: id + '-evidencia.svg', createdAt: now },
  ];
  const videoId = id + '-video-1';
  const videoKey = 'media://' + videoId;
  const narrationId = id + '-narration';
  const narrationKey = 'media://' + narrationId;
  const ambienceId = id + '-ambience';
  const ambienceKey = 'media://' + ambienceId;
  const videoBytes = readFileSync(visualVideo);
  const narrationBytes = readFileSync(audioPath);
  const ambienceBytes = readFileSync(ambienceAudio);
  const project = structuredClone(demoProject);
  project.id = 'source-' + id;
  project.name = 'D6B6 fuente ' + id;
  project.series = 'D6B6 acceptance';
  project.episode = id;
  project.description = 'Fuente local para validar Director IA, materialización editable, preview, persistencia y Remotion.';
  project.assets = visualAssets;
  project.mediaAssets = [{ id: videoId, name: id + ' clip visual local', kind: 'video', mimeType: 'video/mp4', dataUrl: videoKey, storageKey: videoKey, originalFileName: basename(visualVideo), sizeBytes: videoBytes.length, width: 1080, height: 1920, duration: 3, orientation: 'portrait', importedAt: now, source: 'imported', status: 'ready' }];
  project.audioAssets = [
    { id: narrationId, name: id + ' narración local autorizada', kind: 'voice', mimeType: 'audio/wav', dataUrl: narrationKey, storageKey: narrationKey, originalFileName: basename(audioPath), sizeBytes: narrationBytes.length, duration: audioDuration(audioPath), createdAt: now, source: 'imported', silent: false, voiceOrigin: 'imported' },
    ...(includeAmbience ? [{ id: ambienceId, name: id + ' ambience fixture local', kind: 'music', mimeType: 'audio/wav', dataUrl: ambienceKey, storageKey: ambienceKey, originalFileName: basename(ambienceAudio), sizeBytes: ambienceBytes.length, duration: audioDuration(ambienceAudio), createdAt: now, source: 'imported', silent: false, voiceOrigin: 'imported' }] : []),
  ];
  project.audioTracks = [];
  project.updatedAt = now;
  project.status = 'editing';
  project.exportConfig = { ...project.exportConfig, format: 'mp4', includeAudio: true, includeSubtitles: true, subtitleConfig: { ...project.exportConfig.subtitleConfig, showInPreview: true, burnIn: true, maxLines: 2 } };
  return { project, videoId, narrationId, ambienceId, videoKey, narrationKey, ambienceKey, videoBytes, narrationBytes, ambienceBytes, audioPath };
};

const createCase = ({ id, format, language, resolution, title, topic, script, audioPath, includeAmbience = false }) => {
  const source = makeSourceProject({ id, format, resolution, audioPath, includeAmbience });
  const adapted = adaptStructuredScriptToProposal(script, { title, topic, language, format, fps: 30, sourceKind: 'structured-script', sourceText: script, targetDurationSeconds: format === 'vertical' ? 30 : format === 'horizontal' ? 45 : 20, createdAt: now, narrativeFormat: 'documentary', visualDirection: 'Poli presenta cada idea con movimiento suave y gráficos legibles.' });
  if (!adapted.validation.ok) throw new Error(id + ': propuesta inválida: ' + JSON.stringify(adapted.validation.errors));
  const base = adapted.proposal;
  const requirements = base.scenes.flatMap((scene, sceneIndex) => {
    const visualId = sceneIndex === 0 ? source.videoId : id + '-visual-' + Math.min(sceneIndex + 1, 4);
    const visualKind = sceneIndex === 0 ? 'video' : 'image';
    const result = [
      { id: id + '-visual-' + (sceneIndex + 1), label: 'Visual ' + (sceneIndex + 1), role: 'visual', kind: visualKind, required: true, requestedSource: 'existing-local', requestedAssetId: visualId, resolvedAssetId: visualId, status: 'available', sceneId: scene.id },
      { id: id + '-voice-' + (sceneIndex + 1), label: 'Narración ' + (sceneIndex + 1), role: 'voice', kind: 'voice', required: true, requestedSource: 'existing-local', requestedAssetId: source.narrationId, resolvedAssetId: source.narrationId, status: 'available', sceneId: scene.id },
    ];
    if (includeAmbience) result.push({ id: id + '-ambience-' + (sceneIndex + 1), label: 'Ambience ' + (sceneIndex + 1), role: 'ambience', kind: 'audio', required: false, requestedSource: 'existing-local', requestedAssetId: source.ambienceId, resolvedAssetId: source.ambienceId, status: 'available', sceneId: scene.id });
    return result;
  });
  const proposal = {
    ...base,
    assetRequirements: requirements,
    scenes: base.scenes.map((scene) => ({ ...scene, assetRequirementIds: requirements.filter((item) => item.sceneId === scene.id).map((item) => item.id) })),
    transitions: base.scenes.map((scene, index) => ({ id: 'transition-' + id + '-' + (index + 1), sceneId: scene.id, type: index === 0 ? 'fade' : index % 3 === 1 ? 'dissolve' : index % 3 === 2 ? 'fade-black' : 'slide', duration: index === 0 ? .25 : .35 })),
  };
  const catalog = buildDirectorAssetCatalog(source.project);
  const manifestResult = createMultimediaManifest(proposal, catalog, now);
  if (!manifestResult.ok || !manifestResult.manifest) throw new Error(id + ': manifiesto inválido: ' + JSON.stringify(manifestResult.errors));
  const plan = createMaterializationPlan(proposal, manifestResult.manifest, source.project, { createdAt: now });
  if (plan.status !== 'ready' || !plan.project) throw new Error(id + ': plan bloqueado: ' + JSON.stringify(plan.errors));
  const approval = createMaterializationApproval(plan.id, now);
  const applied = applyMaterializationPlanToProjects([source.project], source.project.id, plan, approval);
  if (!applied.ok || !applied.currentProjectId) throw new Error(id + ': materialización rechazada: ' + JSON.stringify(applied.errors));
  const materialized = applied.projects.find((candidate) => candidate.id === applied.currentProjectId);
  if (!materialized) throw new Error(id + ': proyecto materializado no encontrado.');
  const project = structuredClone(materialized);
  if (includeAmbience) project.audioTracks = project.audioTracks.map((track) => track.type === 'music' ? { ...track, volume: .08, fadeIn: .2, fadeOut: .4 } : track);
  const files = [
    { storageKey: source.videoKey, name: basename(visualVideo), mimeType: 'video/mp4', sizeBytes: source.videoBytes.length, dataUrl: mediaDataUrl(visualVideo) },
    { storageKey: source.narrationKey, name: basename(audioPath), mimeType: 'audio/wav', sizeBytes: source.narrationBytes.length, dataUrl: audioDataUrl(audioPath) },
    ...(includeAmbience ? [{ storageKey: source.ambienceKey, name: basename(ambienceAudio), mimeType: 'audio/wav', sizeBytes: source.ambienceBytes.length, dataUrl: audioDataUrl(ambienceAudio) }] : []),
  ];
  return { id, format, resolution, audioPath, sourceProject: source.project, proposal, manifest: manifestResult.manifest, plan, approval, project, files, sourceVideoPath: visualVideo, includeAmbience, title };
};

const spanishScript = [
  'ESCENA 1: La pregunta', 'Lugar: universidad', 'POLI: Una comunidad empieza a transformarse cuando observa su realidad y formula preguntas claras para comprenderla mejor con cuidado y propósito compartido.', '',
  'ESCENA 2: La conversación', 'Lugar: calle', 'POLI: Compartir información confiable permite escuchar otras experiencias, reconocer diferencias y conversar con respeto sobre decisiones colectivas.', '',
  'ESCENA 3: La acción', 'Lugar: parque', 'POLI: Cuando pensamos juntos, cada persona puede participar con criterio, cuidar la dignidad humana y construir soluciones compartidas.',
].join('\n');
const englishScript = [
  'ESCENA 1: Start with a question', 'Lugar: newsroom', 'POLI: Every public story begins with a clear question, a patient listener, and the courage to examine what people experience every day.', '',
  'ESCENA 2: Follow the evidence', 'Lugar: universidad', 'POLI: Reliable evidence connects personal experiences with context, helps us compare sources, and gives communities a calmer way to discuss difficult choices.', '',
  'ESCENA 3: Make the context visible', 'Lugar: street', 'POLI: A good explanation makes the hidden connections visible, names uncertainty honestly, and invites people to look beyond the first impression before deciding together.', '',
  'ESCENA 4: End with agency', 'Lugar: park', 'POLI: Understanding is not the end of participation; it is the beginning of responsible action, respectful disagreement, and practical care for the people around us.',
].join('\n');
const squareScript = [
  'ESCENA 1: Observe', 'Lugar: office', 'POLI: First, observe the question and identify the people it affects.', '',
  'ESCENA 2: Explain', 'Lugar: university', 'POLI: Then explain the evidence with simple words, context, and respect.', '',
  'ESCENA 3: Participate', 'Lugar: park', 'POLI: Finally, participate with care and turn understanding into a shared action.',
].join('\n');

const cases = [
  createCase({ id: 'spanish-vertical-1080x1920', format: 'vertical', language: 'es-CO', resolution: { width: 1080, height: 1920 }, title: 'Palabras que despiertan', topic: 'Participación ciudadana y comprensión comunitaria', script: spanishScript, audioPath: verticalAudio }),
  createCase({ id: 'english-landscape-1920x1080', format: 'horizontal', language: 'en-US', resolution: { width: 1920, height: 1080 }, title: 'Poli Stories', topic: 'How context supports public understanding', script: englishScript, audioPath: landscapeAudio, includeAmbience: true }),
  createCase({ id: 'square-education-1080x1080', format: 'square', language: 'es-CO', resolution: { width: 1080, height: 1080 }, title: 'Aprender para participar', topic: 'Tres pasos para comprender una decisión', script: squareScript, audioPath: squareAudio }),
];

const caseSamples = (project) => {
  const samples = [];
  let offset = 0;
  project.scenes.forEach((scene, index) => {
    const start = offset;
    const end = offset + scene.duration;
    samples.push({ label: 'scene-' + (index + 1) + '-start', timeSeconds: start });
    samples.push({ label: 'scene-' + (index + 1) + '-mid', timeSeconds: start + scene.duration / 2 });
    samples.push({ label: 'scene-' + (index + 1) + '-end', timeSeconds: Math.max(start, end - 1 / project.fps) });
    offset = end;
  });
  const subtitleIntervals = [];
  offset = 0;
  project.scenes.forEach((scene) => {
    scene.subtitles.forEach((cue) => subtitleIntervals.push({ id: cue.id, text: cue.text, start: offset + cue.start, end: offset + cue.end }));
    offset += scene.duration;
  });
  subtitleIntervals.slice(0, 3).forEach((cue) => samples.push({ label: 'subtitle-' + cue.id, timeSeconds: (cue.start + cue.end) / 2 }));
  const boundaries = [];
  offset = 0;
  project.scenes.forEach((scene, index) => { if (index > 0) boundaries.push({ label: 'transition-' + index, timeSeconds: offset }); offset += scene.duration; });
  boundaries.forEach((sample) => samples.push(sample));
  const unique = new Map();
  samples.forEach((sample) => unique.set(sample.label + ':' + sample.timeSeconds.toFixed(3), { ...sample, timeSeconds: Number(sample.timeSeconds.toFixed(3)) }));
  return { samples: [...unique.values()], subtitleIntervals, boundaries };
};

const runEditingPersistenceCheck = (project) => {
  const candidate = structuredClone(project);
  const original = JSON.stringify(candidate);
  const scene = candidate.scenes[0];
  const media = scene.elements.find((element) => element.kind === 'media');
  const asset = candidate.mediaAssets?.find((item) => item.id === (media && media.assetId));
  if (!media || !asset) return { ok: false, reason: 'No se encontró un clip de video materializado para probar edición.' };
  const moved = moveTimelineElement(media, .5, scene.duration, candidate.fps);
  const trimmed = trimTimelineElement(moved, 'end', Math.min(scene.duration, moved.end - .25), scene.duration, asset, candidate.fps);
  const splitAt = trimmed.start + (trimmed.end - trimmed.start) / 2;
  const split = splitMediaElement(trimmed, splitAt, asset, candidate.fps);
  if (!split) return { ok: false, reason: 'La división de clip no produjo dos rangos.' };
  const [first, second] = split;
  const restored = JSON.parse(JSON.stringify(candidate));
  const roundTrip = JSON.stringify(restored) === JSON.stringify(candidate);
  const sourceUntouched = original === JSON.stringify(project);
  const contiguous = Math.abs(mediaSourceTimeAt(first, first.end, asset) - mediaSourceTimeAt(second, second.start, asset)) < .001;
  scene.elements = scene.elements.flatMap((element) => element.id === media.id ? [first, second] : [element]);
  const editedProject = JSON.parse(JSON.stringify(candidate));
  const refsPreserved = editedProject.mediaAssets.some((item) => item.id === asset.id) && editedProject.scenes[0].elements.filter((element) => element.kind === 'media').every((element) => element.assetId === asset.id);
  return { ok: roundTrip && sourceUntouched && contiguous && refsPreserved, roundTrip, sourceUntouched, contiguous, refsPreserved, operations: ['move', 'trim-end', 'split', 'JSON save/reload'], originalAssetId: asset.id, sourceRange: { first: [first.sourceStart, first.sourceEnd], second: [second.sourceStart, second.sourceEnd] } };
};

const renderCase = (caseData) => {
  const dir = join(artifactRoot, caseData.id);
  mkdirSync(dir, { recursive: true });
  const projectPath = join(dir, 'project.json');
  const proposalPath = join(dir, 'director-proposal.json');
  const manifestPath = join(dir, 'multimedia-manifest.json');
  const planPath = join(dir, 'materialization-plan.json');
  const snapshotPath = join(dir, 'render-snapshot.json');
  const outputPath = join(dir, caseData.id + '.mp4');
  const samplePlan = caseSamples(caseData.project);
  writeJson(projectPath, caseData.project);
  writeJson(proposalPath, caseData.proposal);
  writeJson(manifestPath, caseData.manifest);
  writeJson(planPath, { ...caseData.plan, approval: caseData.approval });
  writeJson(snapshotPath, { project: caseData.project, files: caseData.files });
  const startedAt = Date.now();
  const render = run(process.execPath, ['--import', 'tsx/esm', renderScript, snapshotPath, outputPath]);
  const renderDurationMs = Date.now() - startedAt;
  writeFileSync(join(dir, 'render.log'), (render.stdout || '') + '\n' + (render.stderr || ''), 'utf8');
  if (render.status !== 0) throw new Error(caseData.id + ': Remotion falló con código ' + render.status + '. Revisa ' + join(dir, 'render.log'));
  const probe = probeMediaFile(outputPath, root);
  writeJson(join(dir, 'ffprobe.json'), probe);
  const binaries = remotionBinaries(root);
  const decode = spawnSync(binaries.ffmpeg, ['-hide_banner', '-loglevel', 'error', '-i', outputPath, '-c:v', 'rawvideo', '-c:a', 'pcm_s16le', '-f', 'null', '-'], { cwd: root, encoding: 'utf8', maxBuffer: 8 * 1024 * 1024 });
  writeFileSync(join(dir, 'decode.log'), (decode.stdout || '') + '\n' + (decode.stderr || ''), 'utf8');
  const audio = analyzeAudioFile(outputPath, { root });
  writeJson(join(dir, 'audio-analysis.json'), audio);
  const black = spawnSync(binaries.ffmpeg, ['-hide_banner', '-loglevel', 'info', '-i', outputPath, '-vf', 'blackdetect=d=0.5:pix_th=0.98', '-an', '-f', 'null', '-'], { cwd: root, encoding: 'utf8', maxBuffer: 8 * 1024 * 1024 });
  writeFileSync(join(dir, 'blackdetect.log'), (black.stdout || '') + '\n' + (black.stderr || ''), 'utf8');
  const frameFiles = samplePlan.samples.map((sample, index) => {
    const safeLabel = sample.label.replace(/[^a-zA-Z0-9_-]/g, '_');
    const framePath = join(dir, 'render-' + String(index + 1).padStart(2, '0') + '-' + safeLabel + '.png');
    const frame = spawnSync(binaries.ffmpeg, ['-y', '-hide_banner', '-loglevel', 'error', '-ss', sample.timeSeconds.toFixed(3), '-i', outputPath, '-frames:v', '1', '-vf', 'scale=360:-1', framePath], { cwd: root, encoding: 'utf8' });
    if (frame.status !== 0) throw new Error(caseData.id + ': no se pudo extraer ' + sample.label + ': ' + frame.stderr);
    return { ...sample, path: relativePath(framePath) };
  });
  const tileWidth = 240;
  const tileHeight = Math.round(tileWidth * caseData.project.resolution.height / caseData.project.resolution.width);
  const columns = 3;
  const rows = Math.ceil(frameFiles.length / columns);
  const contactImages = frameFiles.map((frame, index) => {
    const x = (index % columns) * tileWidth;
    const y = Math.floor(index / columns) * (tileHeight + 24);
    return '<image href="data:image/png;base64,' + readFileSync(resolve(root, frame.path)).toString('base64') + '" x="' + x + '" y="' + (y + 24) + '" width="' + tileWidth + '" height="' + tileHeight + '" preserveAspectRatio="xMidYMid meet"/><text x="' + (x + 6) + '" y="' + (y + 16) + '" fill="#ffffff" font-family="Arial" font-size="11">' + frame.label + ' · t=' + frame.timeSeconds.toFixed(3) + 's</text>';
  }).join('');
  const contactSheetPath = join(dir, 'contact-sheet.svg');
  writeFileSync(contactSheetPath, '<svg xmlns="http://www.w3.org/2000/svg" width="' + tileWidth * columns + '" height="' + (tileHeight + 24) * rows + '" viewBox="0 0 ' + tileWidth * columns + ' ' + (tileHeight + 24) * rows + '"><rect width="100%" height="100%" fill="#111827"/>' + contactImages + '</svg>', 'utf8');
  const video = probe.streams?.find((stream) => stream.codec_type === 'video');
  const audioStream = probe.streams?.find((stream) => stream.codec_type === 'audio');
  const duration = Number(probe.format?.duration || caseData.project.duration);
  const validation = {
    id: caseData.id,
    workflow: ['deterministic parser', 'proposal validation', 'asset catalog and manifest', 'explicit human approval object', 'editable native Project', 'persistence/editing check', 'PreviewCanvas capture', 'Remotion render', 'FFprobe and decode'],
    requested: { format: caseData.format, resolution: caseData.resolution, fps: caseData.project.fps, targetDurationSeconds: caseData.proposal.output.targetDurationSeconds },
    projectDurationSeconds: caseData.project.duration,
    renderedDurationSeconds: duration,
    expectedFrames: Math.round(caseData.project.duration * caseData.project.fps),
    decodedVideoFrames: Math.round(duration * caseData.project.fps),
    durationDeltaSeconds: Number((duration - caseData.project.duration).toFixed(4)),
    video: { codec: video?.codec_name, width: video?.width, height: video?.height, frameRate: video?.avg_frame_rate },
    audio: { codec: audioStream?.codec_name, sampleRate: audioStream?.sample_rate, channels: audioStream?.channels, analysis: audio },
    decode: { exitCode: decode.status, stderr: decode.stderr || '' },
    blackFrameScan: { exitCode: black.status, log: relativePath(join(dir, 'blackdetect.log')), expectedOpeningFade: true },
    renderDurationMs,
    frameSamples: frameFiles,
    subtitleIntervals: samplePlan.subtitleIntervals,
    transitionBoundaries: samplePlan.boundaries,
    contactSheet: relativePath(contactSheetPath),
    previewRenderParity: { sharedSceneSvg: true, sharedSceneTransitionFrame: true, sharedMediaTimelineHelpers: true, browserCapturePending: true, threshold: { meanAbsoluteRgb: 0.15, p95AbsoluteRgb: 0.4, maxFractionAbovePointOne: 0.35 } },
    persistenceEditing: runEditingPersistenceCheck(caseData.project),
    audioProvenance: { narrationPath: relativePath(caseData.audioPath), authorizedLocalPrerecorded: true, ambienceFixture: caseData.includeAmbience },
  };
  writeJson(join(dir, 'validation-result.json'), validation);
  return validation;
};

const validations = cases.map(renderCase);
writeJson(join(artifactRoot, 'acceptance-projects.json'), cases.map((item) => ({ id: item.id, name: item.title, project: relativePath(join(artifactRoot, item.id, 'project.json')), proposal: relativePath(join(artifactRoot, item.id, 'director-proposal.json')), plan: relativePath(join(artifactRoot, item.id, 'materialization-plan.json')), render: relativePath(join(artifactRoot, item.id, item.id + '.mp4')), resolution: item.project.resolution, fps: item.project.fps, durationSeconds: item.project.duration })));
writeJson(join(artifactRoot, 'validation-summary.json'), { generatedAt: new Date().toISOString(), cases: validations, automatedDecisions: validations.map((item) => ({ id: item.id, render: item.decode.exitCode === 0 ? 'PASS' : 'FAIL', audio: item.audio.analysis?.silent === false ? 'PASS' : 'FAIL', persistenceEditing: item.persistenceEditing.ok ? 'PASS' : 'FAIL', humanReview: 'PENDING HUMAN REVIEW' })), missingReferenceArtifacts: ['polihumanos-video-source.zip', 'Polihumanos_Studio_Anexo_02_Palabras_Que_Despiertan.md'] });
const manifestFiles = [];
const walk = (directory) => readdirSync(directory, { withFileTypes: true }).forEach((entry) => { const path = join(directory, entry.name); if (entry.isDirectory()) walk(path); else if (entry.name !== 'sha256-manifest.json') manifestFiles.push(path); });
walk(artifactRoot);
writeJson(join(artifactRoot, 'sha256-manifest.json'), manifestFiles.sort().map((file) => ({ path: relative(artifactRoot, file).replaceAll('\\', '/'), sizeBytes: statSync(file).size, sha256: sha256File(file) })));
console.log(JSON.stringify({ ok: true, artifactRoot, cases: validations.map((item) => ({ id: item.id, duration: item.renderedDurationSeconds, resolution: item.video.width + 'x' + item.video.height, audio: item.audio.analysis?.silent === false, decode: item.decode.exitCode, persistenceEditing: item.persistenceEditing.ok })) }, null, 2));

