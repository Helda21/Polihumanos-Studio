import { z } from 'zod';
import type { Project } from '../types/project';

const resolutionSchema = z.object({ width: z.number().int().positive(), height: z.number().int().positive() });
const subtitleSchema = z.object({ id: z.string(), start: z.number().nonnegative(), end: z.number().positive(), text: z.string().min(1), emphasis: z.string().optional() });
const anchorSchema = z.object({ enabled: z.boolean(), parentId: z.string().optional(), parentAnchor: z.string().optional(), selfAnchor: z.string().optional(), offsetX: z.number().optional(), offsetY: z.number().optional(), snap: z.boolean().optional() }).optional();
const keyframeSchema = z.object({ time: z.number().nonnegative(), value: z.number(), easing: z.enum(['linear', 'ease-in', 'ease-out', 'ease-in-out']) });
const keyframesSchema = z.object({ x: z.array(keyframeSchema).optional(), y: z.array(keyframeSchema).optional(), scale: z.array(keyframeSchema).optional(), rotation: z.array(keyframeSchema).optional(), opacity: z.array(keyframeSchema).optional(), volume: z.array(keyframeSchema).optional() }).optional();
const cameraKeyframesSchema = z.object({ zoom: z.array(keyframeSchema).optional(), x: z.array(keyframeSchema).optional(), y: z.array(keyframeSchema).optional() }).optional();
const textAnimationSchema = z.enum(['none', 'fade', 'slide-up', 'slide-left', 'pop']);
const textStyleSchema = z.enum(['plain', 'headline', 'dialogue', 'label', 'caption', 'highlight']);
const motionConfigSchema = z.object({ intensity: z.number().min(0).max(1).optional(), speed: z.number().positive().optional(), duration: z.number().positive().optional(), repeat: z.number().int().positive().optional() }).optional();
const elementSchema = z.object({
  id: z.string(), instanceId: z.string().optional(), kind: z.enum(['character', 'object', 'text', 'shape', 'media']), assetId: z.string().optional(), name: z.string(),
  x: z.number(), y: z.number(), scale: z.number().nonnegative(), rotation: z.number(), opacity: z.number().min(0).max(1), layer: z.number(),
  start: z.number().nonnegative(), end: z.number().positive(), expression: z.string().optional(), motion: z.string().optional(), motionConfig: motionConfigSchema, text: z.string().optional(), color: z.string().optional(), fontSize: z.number().positive().optional(), align: z.enum(['left', 'center', 'right']).optional(), fill: z.string().optional(),
  boxWidth: z.number().positive().optional(), boxHeight: z.number().positive().optional(), fontFamily: z.string().optional(), letterSpacing: z.number().optional(), lineHeight: z.number().positive().optional(), background: z.string().optional(), padding: z.number().nonnegative().optional(), entryAnimation: textAnimationSchema.optional(), exitAnimation: textAnimationSchema.optional(), stylePreset: textStyleSchema.optional(),
  parentId: z.string().optional(), groupId: z.string().optional(), pivot: z.object({ x: z.number(), y: z.number() }).optional(), anchor: anchorSchema, locked: z.boolean().optional(), visible: z.boolean().optional(), contentType: z.enum(['title', 'narration', 'dialogue', 'education', 'literal', 'question', 'source', 'credit']).optional(),
  mediaRole: z.enum(['main', 'background', 'secondary', 'overlay']).optional(), width: z.number().positive().optional(), height: z.number().positive().optional(), fit: z.enum(['contain', 'cover', 'fill']).optional(), crop: z.object({ top: z.number().min(0).max(1), right: z.number().min(0).max(1), bottom: z.number().min(0).max(1), left: z.number().min(0).max(1) }).optional(), sourceStart: z.number().nonnegative().optional(), sourceEnd: z.number().positive().optional(), speed: z.number().positive().optional(), volume: z.number().min(0).max(1).optional(), muted: z.boolean().optional(), freezeFrame: z.number().nonnegative().optional(), proxyQuality: z.enum(['auto', 'original', '360p', '480p', '720p']).optional(), separatedAudioTrackId: z.string().optional(), transitionIn: z.object({ type: z.enum(['cut', 'dissolve']), duration: z.number().positive() }).optional(),
  keyframes: keyframesSchema,
});
const cameraSchema = z.object({ zoom: z.number().positive(), x: z.number(), y: z.number(), motion: z.enum(['none', 'push', 'pull', 'pan-left', 'pan-right', 'follow']), intensity: z.number().min(0).max(1), keyframes: cameraKeyframesSchema });
const sceneSchema = z.object({
  id: z.string(), number: z.number().int().positive(), title: z.string(), setting: z.string(), duration: z.number().positive(), narration: z.string().optional(), camera: z.enum(['wide', 'medium', 'close', 'extreme', 'detail']), cameraConfig: cameraSchema.optional(), transition: z.enum(['cut', 'fade', 'slide', 'wipe', 'dissolve', 'fade-black', 'fade-from-black']), transitionDuration: z.number().positive().optional(), elements: z.array(elementSchema), subtitles: z.array(subtitleSchema),
});
const anchorPointSchema = z.object({ id: z.string(), label: z.string(), kind: z.string(), x: z.number(), y: z.number() });
const characterSchema = z.object({ id: z.string(), name: z.string(), role: z.string(), description: z.string(), accent: z.string(), skin: z.string(), clothing: z.string(), defaultExpression: z.string(), defaultMotion: z.string(), tags: z.array(z.string()), variant: z.enum(['mini', 'pro']).optional(), visualBounds: z.object({ x: z.number(), y: z.number(), width: z.number().positive(), height: z.number().positive() }).optional(), pivot: z.object({ x: z.number(), y: z.number() }).optional(), renderScale: z.number().positive().optional(), anchors: z.array(anchorPointSchema).optional() });
const objectSchema = z.object({ id: z.string(), name: z.string(), category: z.string(), description: z.string(), accent: z.string(), anchors: z.array(anchorPointSchema).optional() });
const importedAssetSchema = z.object({ id: z.string(), name: z.string(), category: z.enum(['image', 'illustration', 'texture']), mimeType: z.enum(['image/svg+xml', 'image/png', 'image/jpeg', 'image/webp']), dataUrl: z.string().min(1), storageKey: z.string().optional(), originalFileName: z.string().optional(), sizeBytes: z.number().int().nonnegative().optional(), sha256: z.string().optional(), width: z.number().positive().optional(), height: z.number().positive().optional(), createdAt: z.string(), favorite: z.boolean().optional() });
  const recordingMetadataSchema = z.object({ sessionId: z.string(), recordedAt: z.string(), composition: z.literal('canvas-pip'), screen: z.boolean(), camera: z.boolean(), microphone: z.boolean(), systemAudio: z.boolean(), width: z.number().positive(), height: z.number().positive(), fps: z.number().positive(), codec: z.string().optional(), cameraShape: z.enum(['rectangle', 'rounded', 'square', 'circle']).optional(), audioTrackCount: z.number().int().nonnegative().optional(), audioPeak: z.number().min(0).max(1).optional(), audioRms: z.number().min(0).max(1).optional(), audioRmsDb: z.number().optional(), audioPeakDb: z.number().optional(), audioNonSilentRatio: z.number().min(0).max(1).optional(), audioSilent: z.boolean().optional(), audioContextState: z.string().optional(), audioSourceRms: z.record(z.string(), z.number().min(0).max(1)).optional(), droppedFrames: z.number().int().nonnegative().optional() });
  const mediaAssetSchema = z.object({ id: z.string(), name: z.string(), kind: z.enum(['video', 'image', 'audio']), mimeType: z.string().min(1), storageKey: z.string().min(1), thumbnailKey: z.string().optional(), thumbnailTime: z.number().nonnegative().optional(), proxyKeys: z.object({ '360p': z.string().optional(), '480p': z.string().optional(), '720p': z.string().optional() }).optional(), originalFileName: z.string().min(1), sizeBytes: z.number().int().nonnegative(), containerFormat: z.string().optional(), width: z.number().positive().optional(), height: z.number().positive().optional(), duration: z.number().positive().optional(), fps: z.number().positive().optional(), variableFrameRate: z.boolean().optional(), videoCodec: z.string().optional(), audioCodec: z.string().optional(), bitrate: z.number().nonnegative().optional(), aspectRatio: z.string().optional(), orientation: z.enum(['landscape', 'portrait', 'square', 'unknown']).optional(), rotation: z.number().optional(), hasAudio: z.boolean().optional(), sampleRate: z.number().positive().optional(), audioChannels: z.number().int().positive().optional(), sha256: z.string().optional(), importedAt: z.string(), status: z.enum(['ready', 'missing', 'unsupported', 'processing', 'error']), processingState: z.enum(['idle', 'processing', 'completed', 'cancelled', 'error']).optional(), processingError: z.string().optional(), favorite: z.boolean().optional(), dataUrl: z.string().optional(), recording: recordingMetadataSchema.optional() });
const audioSchema = z.object({ id: z.string(), name: z.string(), type: z.enum(['voice', 'music', 'effect']), source: z.string().optional(), assetId: z.string().optional(), volume: z.number().min(0).max(1), start: z.number().nonnegative(), end: z.number().positive(), speed: z.number().positive().optional(), fadeIn: z.number().nonnegative().optional(), fadeOut: z.number().nonnegative().optional(), pauseBefore: z.number().nonnegative().optional(), pauseAfter: z.number().nonnegative().optional(), clipOffset: z.number().nonnegative().optional(), muted: z.boolean().optional(), solo: z.boolean().optional(), waveform: z.array(z.number().min(0).max(1)).optional(), sourceKind: z.enum(['imported', 'recorded', 'generated']).optional(), characterId: z.string().optional(), instanceId: z.string().optional() });
const audioAssetSchema = z.object({ id: z.string(), name: z.string(), kind: z.enum(['voice', 'recording', 'music', 'effect']), mimeType: z.string(), dataUrl: z.string().min(1), duration: z.number().positive().optional(), sizeBytes: z.number().int().nonnegative().optional(), createdAt: z.string(), source: z.enum(['imported', 'recorded', 'generated']), storageKey: z.string().optional(), originalFileName: z.string().optional(), sha256: z.string().optional(), waveform: z.array(z.number().min(0).max(1)).optional(), sampleRate: z.number().positive().optional(), peak: z.number().nonnegative().optional(), silent: z.boolean().optional(), text: z.string().optional(), provider: z.enum(['local-piper', 'local-kokoro', 'openai', 'elevenlabs', 'google', 'custom']).optional(), jobId: z.string().optional(), voiceId: z.string().optional(), voiceOrigin: z.enum(['model', 'profile', 'recording', 'imported']).optional(), favorite: z.boolean().optional(), voiceProfileId: z.string().optional(), characterId: z.string().optional(), instanceId: z.string().optional() });
const voiceProfileSchema = z.object({ id: z.string(), name: z.string(), provider: z.enum(['local-piper', 'local-kokoro', 'openai', 'elevenlabs', 'google', 'custom']), voiceId: z.string(), language: z.string(), accent: z.string().optional(), speed: z.number().positive(), volume: z.number().min(0).max(1), license: z.string(), characterId: z.string().optional(), sampleAssetId: z.string().optional(), pronunciation: z.record(z.string(), z.string()).optional(), processing: z.object({ normalize: z.boolean().optional(), compression: z.number().min(0).max(1).optional(), noiseReduction: z.number().min(0).max(1).optional() }).optional() });
const audioMixSchema = z.object({ masterVolume: z.number().min(0).max(1), normalize: z.boolean(), ducking: z.boolean(), duckingAmount: z.number().min(0).max(1), maxPeak: z.number().positive().max(1) });
const subtitleConfigSchema = z.object({ showInPreview: z.boolean(), burnIn: z.boolean(), exportSidecar: z.boolean(), maxLines: z.number().int().positive(), fontSize: z.number().positive(), position: z.enum(['top', 'center', 'bottom']), style: z.enum(['dark-box', 'clean', 'highlight']) });
const lastRenderSchema = z.object({ renderedAt: z.string(), variant: z.enum(['full', 'clean', 'no-voices', 'preview']), fileName: z.string(), duration: z.number().positive().optional(), verified: z.boolean().optional() });
const productionSchema = z.object({ status: z.enum(['idea', 'scripted', 'in-production', 'review', 'approved', 'scheduled', 'published']), releaseDate: z.string().optional(), platform: z.string().optional(), socialDescription: z.string().optional(), sources: z.array(z.string()).optional(), lastRender: lastRenderSchema.optional() });
  const teleprompterScriptSchema = z.object({ id: z.string(), name: z.string(), text: z.string(), classification: z.enum(['draft', 'ready', 'archived']), tags: z.array(z.string()).optional(), createdAt: z.string(), updatedAt: z.string() });
  const recordingSceneSchema = z.object({ id: z.string(), name: z.string(), template: z.enum(['full-screen', 'tutorial', 'monologue-vertical', 'tech-presentation', 'poli-acompania', 'educational', 'documentary', 'custom']), description: z.string(), cameraShape: z.enum(['rectangle', 'rounded', 'square', 'circle']), cameraX: z.number(), cameraY: z.number(), cameraScale: z.number().positive(), showPoli: z.boolean(), showTitle: z.boolean(), title: z.string().optional(), background: z.string(), aspect: z.enum(['vertical', 'horizontal', 'square']).optional(), cameraFit: z.enum(['contain', 'cover']).optional(), cameraZoom: z.number().min(1).max(3).optional(), cameraCropX: z.number().min(-1).max(1).optional(), cameraCropY: z.number().min(-1).max(1).optional(), cameraFullFrame: z.boolean().optional(), screenVisible: z.boolean().optional(), cameraVisible: z.boolean().optional(), microphoneEnabled: z.boolean().optional(), systemAudio: z.boolean().optional(), createdAt: z.string(), updatedAt: z.string() });

const projectSchemaBase = z.object({
  schemaVersion: z.enum(['0.2.0', '0.2.2', '0.3.0', '0.3.1', '0.3.2', '0.3.3', '0.4.0']),
  id: z.string(), name: z.string(), series: z.string(), episode: z.string(), description: z.string(),
  format: z.enum(['vertical', 'horizontal', 'square', 'portrait']), resolution: resolutionSchema, fps: z.number().int().positive(), duration: z.number().positive(),
  scenes: z.array(sceneSchema).min(1), characters: z.array(characterSchema), objects: z.array(objectSchema), assets: z.array(importedAssetSchema), mediaAssets: z.array(mediaAssetSchema).optional(), subtitles: z.array(subtitleSchema),
  audioTracks: z.array(audioSchema), audioAssets: z.array(audioAssetSchema), voiceProfiles: z.array(voiceProfileSchema), audioMix: audioMixSchema, exportConfig: z.object({ format: z.enum(['mp4', 'webm']), includeSubtitles: z.boolean(), quality: z.enum(['draft', 'standard', 'high']), includeAudio: z.boolean().optional(), subtitleConfig: subtitleConfigSchema.optional() }),
  constitutionArticleIds: z.array(z.string()).optional(), scriptSource: z.string().optional(), favoriteVoiceIds: z.array(z.string()).optional(), teleprompterScripts: z.array(teleprompterScriptSchema).optional(), recordingScenes: z.array(recordingSceneSchema).optional(), production: productionSchema.optional(), status: z.enum(['editing', 'rendering', 'ready']), createdAt: z.string(), updatedAt: z.string(),
});

export const projectSchema = projectSchemaBase.superRefine((project, context) => {
  const characterIds = new Set(project.characters.map((character) => character.id));
  const objectIds = new Set(project.objects.map((object) => object.id));
  const importedIds = new Set(project.assets.map((asset) => asset.id));
  project.scenes.forEach((scene, sceneIndex) => scene.elements.forEach((element, elementIndex) => {
    if (element.kind === 'character' && (!element.assetId || !characterIds.has(element.assetId))) {
      context.addIssue({ code: 'custom', path: ['scenes', sceneIndex, 'elements', elementIndex, 'assetId'], message: `Personaje desconocido: ${element.assetId ?? 'sin assetId'}` });
    }
    if (element.kind === 'object' && element.assetId && !objectIds.has(element.assetId) && !importedIds.has(element.assetId)) {
      context.addIssue({ code: 'custom', path: ['scenes', sceneIndex, 'elements', elementIndex, 'assetId'], message: `Recurso desconocido: ${element.assetId}` });
    }
    if (element.kind === 'media' && (!element.assetId || !new Set((project.mediaAssets ?? []).map((asset) => asset.id)).has(element.assetId))) {
      context.addIssue({ code: 'custom', path: ['scenes', sceneIndex, 'elements', elementIndex, 'assetId'], message: `MediaAsset desconocido: ${element.assetId ?? 'sin assetId'}` });
    }
  }));
});

const legacySchema = z.object({ schemaVersion: z.literal('0.1.0') });
const defaultCamera = { zoom: 1, x: 0, y: 0, motion: 'none', intensity: 0 } as const;

export const migrateProject = (value: unknown): Project => {
  const candidate = JSON.parse(JSON.stringify(value)) as Record<string, unknown>;
  if (candidate.schemaVersion === '0.1.0' || candidate.schemaVersion === '0.2.0' || candidate.schemaVersion === '0.2.2' || candidate.schemaVersion === '0.3.0' || candidate.schemaVersion === '0.3.1' || candidate.schemaVersion === '0.3.2' || candidate.schemaVersion === '0.3.3') candidate.schemaVersion = '0.4.0';
  if (!Array.isArray(candidate.assets)) candidate.assets = [];
  if (!Array.isArray(candidate.audioAssets)) candidate.audioAssets = [];
  if (!Array.isArray(candidate.mediaAssets)) candidate.mediaAssets = [];
  if (!Array.isArray(candidate.voiceProfiles)) candidate.voiceProfiles = [];
  if (!Array.isArray(candidate.audioTracks)) candidate.audioTracks = [];
  candidate.audioMix = { masterVolume: 1, normalize: true, ducking: true, duckingAmount: .35, maxPeak: .98, ...(candidate.audioMix as Record<string, unknown> | undefined) };
  if (!Array.isArray(candidate.characters)) candidate.characters = [];
  candidate.characters = (candidate.characters as Array<Record<string, unknown>>).map((character) => character.id === 'poli-mini' ? { ...character, variant: 'mini' } : character.id === 'poli' ? { ...character, variant: 'pro' } : character);
  const scenes = Array.isArray(candidate.scenes) ? candidate.scenes : [];
  candidate.scenes = scenes.map((scene) => {
    const record = scene as Record<string, unknown>;
    const elements = Array.isArray(record.elements) ? (record.elements as Array<Record<string, unknown>>).map((element) => ({ ...element, instanceId: element.instanceId ?? element.id })) : [];
    return { ...record, elements, cameraConfig: { ...defaultCamera, ...((record.cameraConfig ?? {}) as Record<string, unknown>) } };
  });
  if (candidate.exportConfig && typeof candidate.exportConfig === 'object') {
    const exportConfig = candidate.exportConfig as Record<string, unknown>;
    exportConfig.subtitleConfig = { showInPreview: true, burnIn: Boolean(exportConfig.includeSubtitles ?? true), exportSidecar: true, maxLines: 2, fontSize: 3.8, position: 'bottom', style: 'dark-box', ...(exportConfig.subtitleConfig as Record<string, unknown> | undefined) };
  }
  return projectSchema.parse(candidate) as Project;
};

export const parseProject = (value: unknown): Project => migrateProject(value);

export const getProjectValidationMessage = (error: unknown): string => {
  if (error instanceof z.ZodError) return error.issues.slice(0, 3).map((issue) => `${issue.path.join('.') || 'proyecto'}: ${issue.message}`).join(' · ');
  return 'El archivo no corresponde a un proyecto Polihumanos válido.';
};

export const isLegacyProject = (value: unknown): boolean => legacySchema.safeParse(value).success;
