import { parseAIVideoPrompt, type AIVideoPromptDefaults } from './aiVideoPlan';
import { parseStructuredScript, type StructuredScript } from './scriptAudio';
import { validateDirectorProposal } from './aiDirectorValidation';
import type { FormatPreset, Resolution } from '../types/project';
import type { DirectorNarrativeFormat, DirectorPlanProposal, DirectorSourceKind, DirectorValidationResult } from './aiDirectorContracts';

export interface DeterministicAdapterOptions {
  title?: string;
  topic?: string;
  language?: string;
  format?: FormatPreset;
  resolution?: Resolution;
  fps?: number;
  targetDurationSeconds?: number;
  sourceKind?: DirectorSourceKind;
  sourceText?: string;
  audience?: string;
  narrativeFormat?: DirectorNarrativeFormat;
  visualDirection?: string;
  createdAt?: string;
}

export interface DeterministicAdapterResult {
  proposal: DirectorPlanProposal;
  validation: DirectorValidationResult<DirectorPlanProposal>;
}

const formatResolution: Record<FormatPreset, Resolution> = {
  vertical: { width: 1080, height: 1920 },
  portrait: { width: 1080, height: 1920 },
  horizontal: { width: 1920, height: 1080 },
  square: { width: 1080, height: 1080 },
};

const stableHash = (value: string): string => {
  let hash = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
};

const stableId = (prefix: string, seed: string): string => `${prefix}-${stableHash(seed)}`;
const lineDuration = (text: string): number => Math.max(2.2, Math.min(12, text.split(/\s+/).filter(Boolean).length / 2.4 + 1));
const sceneDuration = (lines: StructuredScript['scenes'][number]['lines']): number => Math.max(6, lines.reduce((total, line) => total + lineDuration(line.text) + .25, .5) + .8);
const resolutionFor = (format: FormatPreset, override?: Resolution): Resolution => override ?? formatResolution[format];

const buildProposal = (parsed: StructuredScript, options: DeterministicAdapterOptions): DirectorPlanProposal => {
  const sourceText = options.sourceText ?? parsed.source;
  const sourceKind = options.sourceKind ?? 'structured-script';
  const format = options.format ?? 'vertical';
  const title = options.title?.trim() || parsed.scenes[0]?.title || 'Guion determinista';
  const topic = options.topic?.trim() || title;
  const fps = options.fps ?? 30;
  const durations = parsed.scenes.map((scene) => sceneDuration(scene.lines));
  const totalDuration = durations.reduce((sum, duration) => sum + duration, 0);
  const targetDurationSeconds = Math.max(totalDuration, options.targetDurationSeconds ?? totalDuration);
  const proposalSeed = JSON.stringify({ sourceText, title, topic, language: options.language ?? 'es-CO', format, fps, targetDurationSeconds, audience: options.audience, narrativeFormat: options.narrativeFormat, visualDirection: options.visualDirection });
  const proposalId = stableId('director-proposal', proposalSeed);
  const narration: DirectorPlanProposal['narration'] = [];
  let narrationOrder = 0;
  let cursor = 0;
  const scenes: DirectorPlanProposal['scenes'] = parsed.scenes.map((scene, sceneIndex) => {
    const start = cursor;
    const end = start + durations[sceneIndex];
    cursor = end;
    const sceneId = stableId('scene', `${proposalId}:${scene.id}`);
    const narrationSegmentIds = scene.lines.map((line) => {
      const id = stableId('narration', `${proposalId}:${scene.id}:${line.id}`);
      narration.push({ id, sceneId, order: narrationOrder, speaker: line.speaker, text: line.text });
      narrationOrder += 1;
      return id;
    });
    return {
      id: sceneId,
      sequence: sceneIndex + 1,
      title: scene.title,
      setting: scene.setting,
      start,
      end,
      narrationSegmentIds,
      assetRequirementIds: [],
      ...(options.visualDirection ? { visualDirection: options.visualDirection } : {}),
      camera: { shot: scene.lines.length > 1 ? 'medium' as const : 'close' as const, movement: 'static' as const },
    };
  });
  const subtitleRequirement = { id: stableId('subtitles', proposalId), mode: 'phrase-duration' as const, sourceNarrationIds: narration.map((segment) => segment.id), maxLines: 2, style: 'dark-box' as const, position: 'bottom' as const };
  const providers: DirectorPlanProposal['providers'] = [{ id: 'deterministic-parser', label: 'Parser determinista local', mode: 'deterministic', locality: 'local', installed: true, supports: ['scene-planning'], requiresPermission: false, status: 'available' }];
  const inputHash = stableHash(sourceText);
  const provenance = [{ id: stableId('provenance', proposalId), origin: 'deterministic' as const, source: 'src/lib/scriptAudio.ts#parseStructuredScript', inputHash, providerId: 'deterministic-parser', parser: 'parseStructuredScript', ...(options.createdAt ? { createdAt: options.createdAt } : {}) }];
  return {
    contractVersion: '1.0.0',
    id: proposalId,
    brief: {
      id: stableId('brief', proposalId),
      title,
      language: options.language ?? 'es-CO',
      topic,
      sourceText,
      sourceKind,
      targetDurationSeconds,
      ...(options.audience ? { audience: options.audience } : {}),
      ...(options.narrativeFormat ? { narrativeFormat: options.narrativeFormat } : {}),
      ...(options.visualDirection ? { visualDirection: options.visualDirection } : {}),
    },
    output: { format, resolution: resolutionFor(format, options.resolution), fps, targetDurationSeconds },
    scenes,
    narration,
    assetRequirements: [],
    subtitleRequirement,
    transitions: scenes.map((scene, index) => ({ id: stableId('transition', scene.id), sceneId: scene.id, type: index === 0 ? 'fade' as const : 'cut' as const, duration: index === 0 ? .25 : 0 })),
    providers,
    provenance,
    ...(options.createdAt ? { createdAt: options.createdAt } : {}),
  };
};

export const adaptStructuredScriptToProposal = (source: string, options: DeterministicAdapterOptions = {}): DeterministicAdapterResult => {
  if (!source.trim()) throw new Error('El guion estructurado no puede estar vacío.');
  const proposal = buildProposal(parseStructuredScript(source), options);
  return { proposal, validation: validateDirectorProposal(proposal) };
};

export const adaptAIVideoPromptToProposal = (prompt: string, defaults: AIVideoPromptDefaults, options: Omit<DeterministicAdapterOptions, 'format' | 'targetDurationSeconds' | 'sourceKind' | 'sourceText' | 'title'> = {}): DeterministicAdapterResult => {
  if (!prompt.trim()) throw new Error('El prompt no puede estar vacío.');
  const plan = parseAIVideoPrompt(prompt, defaults);
  const proposal = buildProposal(parseStructuredScript(plan.script), { ...options, title: plan.title, format: plan.format, targetDurationSeconds: plan.duration, sourceKind: 'prompt', sourceText: prompt });
  return { proposal, validation: validateDirectorProposal(proposal) };
};
