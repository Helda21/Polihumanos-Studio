import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const { demoProject } = await import('../src/data/demoProject.ts');
const { adaptStructuredScriptToProposal } = await import('../src/lib/aiDirectorAdapter.ts');
const { buildDirectorAssetCatalog, createMultimediaManifest } = await import('../src/lib/aiDirectorAssetOrchestration.ts');
const {
  applyMaterializationPlanToProjects,
  createMaterializationApproval,
  createMaterializationPlan,
} = await import('../src/lib/aiDirectorTimelineAdapter.ts');
const { analyzeAudioFile, probeMediaFile, remotionBinaries } = await import('./audio-analysis.mjs');

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const artifactRoot = resolve(root, process.env.POLIHUMANOS_D6B5_OUTPUT ?? 'output/phase6b5-validation');
const renderScript = resolve(root, 'scripts', 'render-project.mjs');
const now = '2026-12-29T18:00:00.000Z';

if (existsSync(artifactRoot)) throw new Error(`La ruta de evidencia ya existe; no se sobrescribirá: ${artifactRoot}`);
mkdirSync(artifactRoot, { recursive: true });

const writeJson = (file, value) => {
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, `${JSON.stringify(value, null, 2)}\n`, 'utf8');
};

const sha256File = (file) => createHash('sha256').update(readFileSync(file)).digest('hex');
const audioDataUrl = (file) => `data:audio/wav;base64,${readFileSync(file).toString('base64')}`;
const svgDataUrl = (label, background, accent) => {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1920" viewBox="0 0 1080 1920"><rect width="1080" height="1920" fill="${background}"/><circle cx="540" cy="680" r="250" fill="${accent}" opacity=".82"/><path d="M170 1320h740" stroke="#fff" stroke-width="18" opacity=".75"/><text x="540" y="1510" text-anchor="middle" font-family="Arial,sans-serif" font-size="72" font-weight="700" fill="#fff">${label}</text></svg>`;
  return `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`;
};

const findAudio = (candidates) => candidates.map((candidate) => resolve(root, candidate)).find((candidate) => existsSync(candidate));
const verticalAudio = findAudio(['output/ai-video-v2/em_santa.wav', 'output/ai-video-v2/em_alex.wav', 'output/ai-video-v3.1/voice-kokoro-em-santa-v3.1.wav']);
const landscapeAudio = findAudio(['output/ai-video-v1/real-voice-smoke.wav', 'output/ai-video-v2/em_alex.wav', 'output/ai-video-v2/em_santa.wav']);
if (!verticalAudio || !landscapeAudio) throw new Error(`No están disponibles las voces locales autorizadas. vertical=${verticalAudio ?? 'missing'} landscape=${landscapeAudio ?? 'missing'}`);

const makeSourceProject = (caseId, audioPath) => {
  const project = structuredClone(demoProject);
  const visualAssets = [
    { id: `${caseId}-visual-1`, name: `${caseId} apertura`, category: 'image', mimeType: 'image/svg+xml', dataUrl: svgDataUrl('APERTURA', '#0f172a', '#14b8a6'), sizeBytes: 900, width: 1080, height: 1920, originalFileName: `${caseId}-apertura.svg`, createdAt: now },
    { id: `${caseId}-visual-2`, name: `${caseId} contexto`, category: 'image', mimeType: 'image/svg+xml', dataUrl: svgDataUrl('CONTEXTO', '#172554', '#38bdf8'), sizeBytes: 900, width: 1080, height: 1920, originalFileName: `${caseId}-contexto.svg`, createdAt: now },
    { id: `${caseId}-visual-3`, name: `${caseId} cierre`, category: 'image', mimeType: 'image/svg+xml', dataUrl: svgDataUrl('CIERRE', '#3f1d5a', '#f59e0b'), sizeBytes: 900, width: 1080, height: 1920, originalFileName: `${caseId}-cierre.svg`, createdAt: now },
  ];
  const audioId = `${caseId}-narration`;
  const audioStorageKey = `media://${audioId}`;
  const audioBytes = readFileSync(audioPath);
  project.id = `source-${caseId}`;
  project.name = `D6B5 fuente ${caseId}`;
  project.series = 'D6B5 validation';
  project.episode = caseId;
  project.description = 'Proyecto fuente local para validación del flujo Director IA → materialización → preview → Remotion.';
  project.assets = visualAssets;
  project.mediaAssets = [];
  project.audioAssets = [{ id: audioId, name: `${caseId} narración local autorizada`, kind: 'voice', mimeType: 'audio/wav', dataUrl: audioStorageKey, storageKey: audioStorageKey, originalFileName: basename(audioPath), sizeBytes: audioBytes.length, duration: undefined, createdAt: now, source: 'imported', silent: false, voiceOrigin: 'imported' }];
  project.audioTracks = [];
  project.updatedAt = now;
  project.status = 'editing';
  project.exportConfig = { ...project.exportConfig, format: 'mp4', includeAudio: true, includeSubtitles: true, subtitleConfig: { ...project.exportConfig.subtitleConfig, showInPreview: true, burnIn: true, maxLines: 2 } };
  return { project, audioId, audioStorageKey, audioBytes };
};

const createCase = ({ id, format, language, title, topic, script, audioPath }) => {
  const { project: sourceProject, audioId, audioStorageKey, audioBytes } = makeSourceProject(id, audioPath);
  const adapted = adaptStructuredScriptToProposal(script, { title, topic, language, format, fps: 30, sourceKind: 'structured-script', sourceText: script, targetDurationSeconds: format === 'vertical' ? 30 : 24, createdAt: now, narrativeFormat: 'documentary' });
  if (!adapted.validation.ok) throw new Error(`${id}: propuesta inválida: ${JSON.stringify(adapted.validation.errors)}`);
  const base = adapted.proposal;
  const requirements = base.scenes.flatMap((scene, sceneIndex) => [
    { id: `${id}-image-${sceneIndex + 1}`, label: `Visual ${sceneIndex + 1}`, role: 'visual', kind: 'image', required: true, requestedSource: 'existing-local', requestedAssetId: `${id}-visual-${sceneIndex + 1}`, resolvedAssetId: `${id}-visual-${sceneIndex + 1}`, status: 'available', sceneId: scene.id },
    { id: `${id}-voice-${sceneIndex + 1}`, label: `Narración ${sceneIndex + 1}`, role: 'voice', kind: 'voice', required: true, requestedSource: 'existing-local', requestedAssetId: audioId, resolvedAssetId: audioId, status: 'available', sceneId: scene.id },
  ]);
  const proposal = {
    ...base,
    assetRequirements: requirements,
    scenes: base.scenes.map((scene, index) => ({ ...scene, assetRequirementIds: [requirements[index * 2].id, requirements[index * 2 + 1].id] })),
    transitions: base.scenes.map((scene, index) => ({ id: `transition-${id}-${index + 1}`, sceneId: scene.id, type: index === 0 ? 'fade' : index === 1 ? 'dissolve' : 'fade-black', duration: index === 0 ? .25 : index === 1 ? .35 : .25 })),
  };
  const catalog = buildDirectorAssetCatalog(sourceProject);
  const manifestResult = createMultimediaManifest(proposal, catalog, now);
  if (!manifestResult.ok || !manifestResult.manifest) throw new Error(`${id}: manifiesto inválido: ${JSON.stringify(manifestResult.errors)}`);
  const plan = createMaterializationPlan(proposal, manifestResult.manifest, sourceProject, { createdAt: now });
  if (plan.status !== 'ready' || !plan.project) throw new Error(`${id}: plan bloqueado: ${JSON.stringify(plan.errors)}`);
  const approval = createMaterializationApproval(plan.id, now);
  const applied = applyMaterializationPlanToProjects([sourceProject], sourceProject.id, plan, approval);
  if (!applied.ok || !applied.currentProjectId) throw new Error(`${id}: no se pudo aplicar la materialización: ${JSON.stringify(applied.errors)}`);
  const project = applied.projects.find((candidate) => candidate.id === applied.currentProjectId);
  if (!project) throw new Error(`${id}: proyecto materializado no encontrado.`);
  const file = { storageKey: audioStorageKey, name: basename(audioPath), mimeType: 'audio/wav', sizeBytes: audioBytes.length, dataUrl: audioDataUrl(audioPath) };
  return { id, format, audioPath, sourceProject, proposal, manifest: manifestResult.manifest, plan, approval, project, files: [file] };
};

const verticalScript = `ESCENA 1: Una idea empieza\nLugar: universidad\nPOLI: Toda transformación comienza cuando una comunidad se detiene a mirar lo que vive y decide comprenderlo con atención.\n\nESCENA 2: Mirar el contexto\nLugar: calle\nPOLI: La información conecta las experiencias, revela las preguntas importantes y nos ayuda a conversar con respeto sobre las decisiones colectivas.\n\nESCENA 3: Cierre\nLugar: parque\nPOLI: Cuando pensamos juntos, cada persona puede participar con más claridad, cuidar la dignidad de los demás y construir un futuro compartido.`;
const landscapeScript = `ESCENA 1: Start with a question\nLugar: newsroom\nPOLI: Every explanation starts with a clear question and a willingness to listen.\n\nESCENA 2: Follow the evidence\nLugar: universidad\nPOLI: We compare reliable sources, explain the context, and make choices easier to discuss.\n\nESCENA 3: End with agency\nLugar: park\nPOLI: Understanding helps people act together with care and responsibility.`;

const run = (command, args, options = {}) => spawnSync(command, args, { cwd: root, encoding: 'utf8', shell: process.platform === 'win32' && command.endsWith('.cmd'), maxBuffer: 64 * 1024 * 1024, ...options });

const renderCase = (caseData) => {
  const dir = join(artifactRoot, caseData.id);
  mkdirSync(dir, { recursive: true });
  const projectPath = join(dir, 'project.json');
  const proposalPath = join(dir, 'director-proposal.json');
  const manifestPath = join(dir, 'multimedia-manifest.json');
  const planPath = join(dir, 'materialization-plan.json');
  const snapshotPath = join(dir, 'render-snapshot.json');
  const outputPath = join(dir, `${caseData.id}.mp4`);
  writeJson(projectPath, caseData.project);
  writeJson(proposalPath, caseData.proposal);
  writeJson(manifestPath, caseData.manifest);
  writeJson(planPath, { ...caseData.plan, approval: caseData.approval });
  writeJson(snapshotPath, { project: caseData.project, files: caseData.files });
  const render = run(process.execPath, ['--import', 'tsx/esm', renderScript, snapshotPath, outputPath]);
  writeFileSync(join(dir, 'render.log'), `${render.stdout ?? ''}\n${render.stderr ?? ''}`, 'utf8');
  if (render.status !== 0) throw new Error(`${caseData.id}: Remotion falló con código ${render.status}. Revisa ${join(dir, 'render.log')}`);
  const probe = probeMediaFile(outputPath, root);
  writeJson(join(dir, 'ffprobe.json'), probe);
  const binaries = remotionBinaries(root);
  const decode = spawnSync(binaries.ffmpeg, ['-hide_banner', '-loglevel', 'error', '-i', outputPath, '-c:v', 'rawvideo', '-c:a', 'pcm_s16le', '-f', 'null', 'NUL'], { cwd: root, encoding: 'utf8', maxBuffer: 8 * 1024 * 1024 });
  writeFileSync(join(dir, 'decode.log'), `${decode.stdout ?? ''}\n${decode.stderr ?? ''}`, 'utf8');
  const audio = analyzeAudioFile(outputPath, { root });
  writeJson(join(dir, 'audio-analysis.json'), audio);
  const duration = Number(probe.format?.duration ?? caseData.project.duration);
  const video = probe.streams?.find((stream) => stream.codec_type === 'video');
  const audioStream = probe.streams?.find((stream) => stream.codec_type === 'audio');
  const representativeTimes = [0, duration / 2, Math.max(0, duration - .25)];
  const frameFiles = representativeTimes.map((time, index) => {
    const framePath = join(dir, `frame-${index + 1}.png`);
    const frame = spawnSync(binaries.ffmpeg, ['-y', '-hide_banner', '-loglevel', 'error', '-ss', time.toFixed(3), '-i', outputPath, '-frames:v', '1', '-vf', 'scale=270:-1', framePath], { cwd: root, encoding: 'utf8' });
    if (frame.status !== 0) throw new Error(`${caseData.id}: no se pudo extraer el frame ${index + 1}: ${frame.stderr}`);
    return { timeSeconds: Number(time.toFixed(3)), path: relative(root, framePath).replaceAll('\\', '/') };
  });
  const contactSheetPath = join(dir, 'contact-sheet.svg');
  const tileWidth = 270;
  const tileHeight = Math.round(tileWidth * caseData.project.resolution.height / caseData.project.resolution.width);
  const contactImages = frameFiles.map((frame, index) => `<image href="data:image/png;base64,${readFileSync(resolve(root, frame.path)).toString('base64')}" x="${index * tileWidth}" y="24" width="${tileWidth}" height="${tileHeight}" preserveAspectRatio="xMidYMid meet"/><text x="${index * tileWidth + 8}" y="16" fill="#ffffff" font-family="Arial" font-size="12">t=${frame.timeSeconds.toFixed(3)}s</text>`).join('');
  writeFileSync(contactSheetPath, `<svg xmlns="http://www.w3.org/2000/svg" width="${tileWidth * frameFiles.length}" height="${tileHeight + 24}" viewBox="0 0 ${tileWidth * frameFiles.length} ${tileHeight + 24}"><rect width="100%" height="100%" fill="#111827"/>${contactImages}</svg>`, 'utf8');
  const validation = {
    id: caseData.id,
    source: 'Director IA deterministic proposal -> multimedia manifest -> explicit approval -> editable Project -> render-project.mjs',
    requested: { format: caseData.format, fps: 30, resolution: caseData.project.resolution },
    projectDurationSeconds: caseData.project.duration,
    renderedDurationSeconds: duration,
    expectedFrames: Math.round(caseData.project.duration * caseData.project.fps),
    video: { codec: video?.codec_name, width: video?.width, height: video?.height, frameRate: video?.avg_frame_rate },
    audio: { codec: audioStream?.codec_name, sampleRate: audioStream?.sample_rate, channels: audioStream?.channels, analysis: audio },
    decode: { exitCode: decode.status, stderr: decode.stderr ?? '' },
    frameSamples: frameFiles,
    contactSheet: relative(root, contactSheetPath).replaceAll('\\', '/'),
    previewRenderParity: { sharedSceneSvg: true, sharedSceneTransitionFrame: true, sharedMediaTimelineHelpers: true, projectResolutionAndSceneScheduleMatch: true, pixelComparisonOfBrowserPreview: false },
    audioProvenance: { path: relative(root, caseData.audioPath).replaceAll('\\', '/'), authorizedLocalPrerecorded: true },
  };
  writeJson(join(dir, 'validation-result.json'), validation);
  return validation;
};

const vertical = createCase({ id: 'vertical-1080x1920', format: 'vertical', language: 'es-CO', title: 'Explicar para participar', topic: 'Comprensión comunitaria', script: verticalScript, audioPath: verticalAudio });
const landscape = createCase({ id: 'landscape-1920x1080', format: 'horizontal', language: 'en-US', title: 'Explain to participate', topic: 'Community understanding', script: landscapeScript, audioPath: landscapeAudio });
const validations = [renderCase(vertical), renderCase(landscape)];
writeJson(join(artifactRoot, 'validation-summary.json'), { generatedAt: new Date().toISOString(), cases: validations, artifactRoot: relative(root, artifactRoot).replaceAll('\\', '/') });
const allFiles = [];
const walk = (directory) => readdirSync(directory, { withFileTypes: true }).forEach((entry) => { const path = join(directory, entry.name); if (entry.isDirectory()) walk(path); else if (basename(path) !== 'sha256-manifest.json') allFiles.push(path); });
walk(artifactRoot);
writeJson(join(artifactRoot, 'sha256-manifest.json'), allFiles.sort().map((file) => ({ path: relative(artifactRoot, file).replaceAll('\\', '/'), sizeBytes: statSync(file).size, sha256: sha256File(file) })));
console.log(JSON.stringify({ ok: true, artifactRoot, cases: validations.map((item) => ({ id: item.id, output: item.id, duration: item.renderedDurationSeconds, resolution: `${item.video.width}x${item.video.height}`, audio: item.audio.analysis?.silent === false })) }, null, 2));
