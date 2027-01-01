import { buildDirectorAssetCatalog, isCatalogEntryCompatible, validateMultimediaManifest, type DirectorAssetCatalogEntry, type DirectorMultimediaManifest, type ResourceAssignment } from './aiDirectorAssetOrchestration';
import { validateDirectorProposal } from './aiDirectorValidation';
import { projectSchema } from './projectSchema';
import type { DirectorAssetRequirement, DirectorAssetRole, DirectorPlanProposal, DirectorValidationIssue } from './aiDirectorContracts';
import type { AudioAsset, AudioTrack, CameraConfig, Project, Scene, SceneTransition, SubtitleCue, TimelineElement } from '../types/project';

export const AI_DIRECTOR_MATERIALIZATION_VERSION = '1.0.0' as const;

export type MaterializationStatus = 'ready' | 'blocked';
export type MaterializationClipKind = 'video' | 'image' | 'audio' | 'subtitle';

export interface MaterializationClipPreview {
  id: string;
  kind: MaterializationClipKind;
  sceneId: string;
  label: string;
  assetId?: string;
  start: number;
  end: number;
  sourceStart?: number;
  sourceEnd?: number;
  timingBasis?: 'estimated' | 'imported' | 'verified';
}

export interface MaterializationSummary {
  scenesToCreate: number;
  tracksToCreateOrReuse: string[];
  clipsToInsert: number;
  assetReferences: number;
  expectedDuration: number;
  unresolvedRequired: string[];
  unresolvedOptional: string[];
  timingConflicts: string[];
  unsupportedFeatures: string[];
}

export interface MaterializationPlan {
  version: typeof AI_DIRECTOR_MATERIALIZATION_VERSION;
  id: string;
  proposalId: string;
  sourceProjectId: string;
  sourceProjectFingerprint: string;
  manifestFingerprint: string;
  createdAt: string;
  status: MaterializationStatus;
  project?: Project;
  clips: MaterializationClipPreview[];
  summary: MaterializationSummary;
  errors: DirectorValidationIssue[];
  warnings: DirectorValidationIssue[];
}

export interface MaterializationApproval {
  planId: string;
  approvalId: string;
  approvedBy: 'user';
  approvedAt: string;
}

export interface MaterializationApplyResult {
  ok: boolean;
  projects: Project[];
  currentProjectId?: string;
  errors: DirectorValidationIssue[];
}

export interface MaterializationOptions {
  createdAt?: string;
}

const frameDuration = (fps: number) => 1 / Math.max(1, fps);
const nowIso = () => new Date().toISOString();

const stableHash = (value: string): string => {
  let hash = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
};

const issue = (severity: 'error' | 'warning', code: string, path: Array<string | number>, message: string, action: string): DirectorValidationIssue => ({ severity, code, path, message, action });

const sourceProjectFingerprint = (project: Project): string => stableHash(JSON.stringify({
  id: project.id,
  updatedAt: project.updatedAt,
  schemaVersion: project.schemaVersion,
  scenes: project.scenes.map((scene) => ({ id: scene.id, duration: scene.duration, elements: scene.elements.map((element) => ({ id: element.id, assetId: element.assetId, start: element.start, end: element.end, sourceStart: element.sourceStart, sourceEnd: element.sourceEnd })) })),
  assets: project.assets.map((asset) => ({ id: asset.id, sha256: asset.sha256, storageKey: asset.storageKey })),
  mediaAssets: (project.mediaAssets ?? []).map((asset) => ({ id: asset.id, sha256: asset.sha256, storageKey: asset.storageKey, duration: asset.duration, status: asset.status })),
  audioAssets: project.audioAssets.map((asset) => ({ id: asset.id, sha256: asset.sha256, storageKey: asset.storageKey, duration: asset.duration, silent: asset.silent })),
}));

const manifestFingerprint = (manifest: DirectorMultimediaManifest): string => stableHash(JSON.stringify({
  proposalId: manifest.proposalId,
  requirements: manifest.requirements,
  resources: manifest.resources,
  narration: manifest.narration,
  subtitles: manifest.subtitles,
}));

const sceneCamera = (shot: DirectorPlanProposal['scenes'][number]['camera']): Scene['camera'] => {
  switch (shot?.shot) {
    case 'wide': return 'wide';
    case 'medium': return 'medium';
    case 'close': return 'close';
    case 'detail': return 'detail';
    case 'overhead': return 'wide';
    case 'custom': return 'medium';
    default: return 'medium';
  }
};

const cameraConfigFor = (shot: DirectorPlanProposal['scenes'][number]['camera']): CameraConfig => {
  const motion = shot?.movement === 'push-in' ? 'push' : shot?.movement === 'pull-out' ? 'pull' : shot?.movement === 'pan-left' ? 'pan-left' : shot?.movement === 'pan-right' ? 'pan-right' : shot?.movement === 'tracking' ? 'follow' : 'none';
  const zoom = shot?.shot === 'close' || shot?.shot === 'detail' ? 1.08 : shot?.shot === 'medium' ? 1.03 : 1;
  return { zoom, x: 0, y: 0, motion, intensity: motion === 'none' ? 0 : .45 };
};

const transitionFor = (proposal: DirectorPlanProposal, sceneId: string): { type: SceneTransition; duration?: number } => {
  const transition = proposal.transitions.find((item) => item.sceneId === sceneId);
  if (!transition) return { type: 'cut' };
  return { type: transition.type, ...(transition.duration > 0 ? { duration: transition.duration } : {}) };
};

const sceneRequirement = (proposal: DirectorPlanProposal, sceneId: string, requirementId: string): DirectorAssetRequirement | undefined => proposal.assetRequirements.find((item) => item.id === requirementId && (item.sceneId === sceneId || proposal.scenes.find((scene) => scene.id === sceneId)?.assetRequirementIds.includes(item.id)));

const resourceFor = (manifest: DirectorMultimediaManifest, requirementId: string): ResourceAssignment | undefined => manifest.resources.find((item) => item.requirementId === requirementId);

const sceneStartById = (proposal: DirectorPlanProposal): Map<string, number> => {
  let offset = 0;
  const result = new Map<string, number>();
  proposal.scenes.slice().sort((left, right) => left.sequence - right.sequence).forEach((scene) => { result.set(scene.id, offset); offset += scene.end - scene.start; });
  return result;
};

const visualElement = (planId: string, sceneId: string, requirement: DirectorAssetRequirement, resource: ResourceAssignment, entry: DirectorAssetCatalogEntry, sourceProject: Project, localDuration: number, layer: number, warnings: DirectorValidationIssue[]): TimelineElement | undefined => {
  const id = `element:${stableHash(`${planId}:${sceneId}:${requirement.id}`)}`;
  const media = sourceProject.mediaAssets?.find((asset) => asset.id === resource.assignedAssetId);
  const imported = sourceProject.assets.find((asset) => asset.id === resource.assignedAssetId);
  if (entry.kind === 'video' || media) {
    if (!media || (media.kind !== 'video' && media.kind !== 'image')) return undefined;
    const assetDuration = media.duration ?? localDuration;
    const end = Math.max(frameDuration(sourceProject.fps), Math.min(localDuration, assetDuration));
    if (assetDuration < localDuration) warnings.push(issue('warning', 'MEDIA_SHORTER_THAN_SCENE', ['resources', requirement.id], `${media.name} dura ${assetDuration.toFixed(2)} s y se ajustó a la escena.`, 'Revisa o reemplaza el recurso desde el editor audiovisual.'));
    const portrait = media.orientation === 'portrait' || (media.width !== undefined && media.height !== undefined && media.height > media.width);
    return { id, instanceId: `${id}:instance`, kind: 'media', assetId: media.id, name: requirement.label, x: 50, y: 89, width: portrait ? 88 : 76, height: portrait ? 120 : 76, scale: 1, rotation: 0, opacity: 1, layer, start: 0, end, mediaRole: requirement.role === 'graphic' ? 'overlay' : requirement.role === 'visual' ? 'main' : 'secondary', fit: 'contain', sourceStart: 0, ...(media.duration !== undefined ? { sourceEnd: Math.min(media.duration, end) } : {}), speed: 1, volume: 0, muted: true, proxyQuality: 'auto', visible: true };
  }
  if (imported) {
    const ratio = imported.width && imported.height ? imported.width / imported.height : 1;
    const width = ratio >= 1.2 ? 78 : 68;
    const height = ratio <= .8 ? 92 : 68;
    return { id, instanceId: `${id}:instance`, kind: 'object', assetId: imported.id, name: requirement.label, x: requirement.role === 'graphic' ? 50 : 50, y: requirement.role === 'graphic' ? 42 : 82, width, height, scale: 1, rotation: 0, opacity: 1, layer, start: 0, end: localDuration, visible: true };
  }
  return undefined;
};

const audioTypeFor = (role: DirectorAssetRole): AudioTrack['type'] => role === 'music' || role === 'ambience' ? 'music' : role === 'sound-effect' ? 'effect' : 'voice';

const createAudioTrack = (id: string, name: string, asset: AudioAsset, type: AudioTrack['type'], start: number, requestedDuration: number, projectDuration: number, fps: number, warnings: DirectorValidationIssue[]): AudioTrack => {
  const actualDuration = asset.duration ?? requestedDuration;
  const end = Math.min(projectDuration, start + Math.max(frameDuration(fps), actualDuration));
  if (asset.duration === undefined) warnings.push(issue('warning', 'AUDIO_DURATION_UNKNOWN', ['audioTracks', id], `${asset.name} no declara duración; se usa la estimación de la narración.`, 'Inspecciona el audio antes de exportar.'));
  if (start + actualDuration > projectDuration + frameDuration(30)) warnings.push(issue('warning', 'AUDIO_CLIPPED_TO_PROJECT', ['audioTracks', id], `${asset.name} excede la duración del proyecto y se recorta al límite.`, 'Ajusta la duración de la escena o el asset en el editor.'));
  return { id, name, type, assetId: asset.id, volume: 1, start, end, speed: 1, fadeIn: .08, fadeOut: .12, muted: false, sourceKind: asset.source, waveform: asset.waveform };
};

const buildSubtitleCues = (proposal: DirectorPlanProposal, manifest: DirectorMultimediaManifest, sceneId: string, localDuration: number, fps: number, clips: MaterializationClipPreview[], warnings: DirectorValidationIssue[], errors: DirectorValidationIssue[]): SubtitleCue[] => {
  const narration = manifest.narration.filter((item) => item.sceneId === sceneId).sort((left, right) => (proposal.narration.find((segment) => segment.id === left.narrationId)?.order ?? 0) - (proposal.narration.find((segment) => segment.id === right.narrationId)?.order ?? 0));
  const frame = frameDuration(fps);
  let cursor = 0;
  return narration.flatMap((item) => {
    const requested = item.requestedDurationSeconds ?? Math.max(1, item.text.split(/\s+/).filter(Boolean).length / 2.5);
    const start = cursor;
    const end = Math.min(localDuration, start + requested);
    cursor = end;
    if (end - start < frame) {
      errors.push(issue('error', 'SUBTITLE_TIMING_OUT_OF_BOUNDS', ['narration', item.narrationId], `No hay espacio temporal para el subtítulo de ${item.speaker}.`, 'Amplía la escena o revisa la estimación de narración.'));
      return [];
    }
    if (item.timingBasis !== 'verified' || !item.alignmentVerified) warnings.push(issue('warning', 'SUBTITLE_TIMING_ESTIMATED', ['narration', item.narrationId], `El subtítulo de ${item.speaker} se materializa con tiempo estimado, no verificado contra audio.`, 'Revisa y alinea el cue después de asignar el WAV real.'));
    const cue: SubtitleCue = { id: `subtitle:${stableHash(`${proposal.id}:${sceneId}:${item.narrationId}`)}`, start, end, text: item.text };
    clips.push({ id: cue.id, kind: 'subtitle', sceneId, label: item.text, start, end, timingBasis: item.timingBasis });
    return [cue];
  });
};

const emptySummary = (): MaterializationSummary => ({ scenesToCreate: 0, tracksToCreateOrReuse: [], clipsToInsert: 0, assetReferences: 0, expectedDuration: 0, unresolvedRequired: [], unresolvedOptional: [], timingConflicts: [], unsupportedFeatures: [] });

export const createMaterializationPlan = (proposal: DirectorPlanProposal, manifest: DirectorMultimediaManifest, sourceProject: Project, options: MaterializationOptions = {}): MaterializationPlan => {
  const createdAt = options.createdAt ?? nowIso();
  const summary = emptySummary();
  const clips: MaterializationClipPreview[] = [];
  const errors: DirectorValidationIssue[] = [];
  const warnings: DirectorValidationIssue[] = [];
  const proposalValidation = validateDirectorProposal(proposal);
  const manifestValidation = validateMultimediaManifest(manifest);
  const sourceFingerprint = sourceProjectFingerprint(sourceProject);
  const sourceCatalog = buildDirectorAssetCatalog(sourceProject);
  const manifestFp = manifestFingerprint(manifest);
  const planId = `materialization:${stableHash(`${proposal.id}:${sourceFingerprint}:${manifestFp}`)}`;
  const addUnique = (list: string[], value: string) => { if (!list.includes(value)) list.push(value); };

  if (!proposalValidation.ok) errors.push(...proposalValidation.errors);
  if (!manifestValidation.ok) errors.push(...manifestValidation.errors);
  warnings.push(...proposalValidation.warnings, ...manifestValidation.warnings);
  if (!manifestValidation.manifest || !proposalValidation.value) {
    return { version: AI_DIRECTOR_MATERIALIZATION_VERSION, id: planId, proposalId: proposal.id, sourceProjectId: sourceProject.id, sourceProjectFingerprint: sourceFingerprint, manifestFingerprint: manifestFp, createdAt, status: 'blocked', clips, summary, errors, warnings };
  }

  const starts = sceneStartById(proposal);
  const sceneDrafts: Scene[] = [];
  const audioTracks: AudioTrack[] = [];
  const usedAudioRequirements = new Set<string>();
  let projectDuration = 0;
  proposal.scenes.slice().sort((left, right) => left.sequence - right.sequence).forEach((proposalScene) => {
    const localDuration = Math.max(frameDuration(proposal.output.fps), proposalScene.end - proposalScene.start);
    const sceneStart = starts.get(proposalScene.id) ?? projectDuration;
    const transition = transitionFor(proposal, proposalScene.id);
    const scene: Scene = { id: `scene:${stableHash(`${planId}:${proposalScene.id}`)}`, number: proposalScene.sequence, title: proposalScene.title, setting: proposalScene.setting, duration: localDuration, narration: proposal.narration.filter((item) => item.sceneId === proposalScene.id).sort((left, right) => left.order - right.order).map((item) => item.text).join(' '), camera: sceneCamera(proposalScene.camera), cameraConfig: cameraConfigFor(proposalScene.camera), transition: transition.type, ...(transition.duration ? { transitionDuration: transition.duration } : {}), elements: [], subtitles: [] };
    summary.scenesToCreate += 1;
    if (proposalScene.camera?.shot === 'overhead' || proposalScene.camera?.shot === 'custom') summary.unsupportedFeatures.push(`Plano ${proposalScene.camera.shot} adaptado en ${proposalScene.id}.`);
    if (proposalScene.camera?.movement === 'custom') summary.unsupportedFeatures.push(`Movimiento de cámara custom no representado en ${proposalScene.id}.`);
    const requirementIds = proposalScene.assetRequirementIds.length ? proposalScene.assetRequirementIds : proposal.assetRequirements.filter((item) => item.sceneId === proposalScene.id).map((item) => item.id);
    requirementIds.forEach((requirementId, index) => {
      const requirement = sceneRequirement(proposal, proposalScene.id, requirementId);
      const resource = resourceFor(manifest, requirementId);
      if (!requirement || !resource) return;
      const assignedId = resource.assignedAssetId;
      const entry = assignedId ? sourceCatalog.find((item) => item.id === assignedId) : undefined;
      if (resource.lifecycle !== 'ready' || !assignedId || !entry) {
        if (requirement.required) summary.unresolvedRequired.push(requirement.label); else summary.unresolvedOptional.push(requirement.label);
        (requirement.required ? errors : warnings).push(issue(requirement.required ? 'error' : 'warning', requirement.required ? 'REQUIRED_RESOURCE_NOT_READY' : 'OPTIONAL_RESOURCE_NOT_READY', ['resources', requirementId], `${requirement.label} no está listo para materializarse.`, 'Asigna un recurso compatible y vuelve a previsualizar el timeline.'));
        return;
      }
      const compatibility = isCatalogEntryCompatible(requirement, entry);
      if (!compatibility.compatible) {
        errors.push(issue('error', 'MATERIALIZATION_ASSET_INCOMPATIBLE', ['resources', requirementId], `${requirement.label}: ${compatibility.reasons.join('; ')}.`, 'Corrige la asignación en el panel multimedia.'));
        return;
      }
      if (requirement.kind === 'voice' || requirement.role === 'voice' || requirement.role === 'dialogue' || ['ambience', 'music', 'sound-effect', 'audio'].includes(requirement.role)) {
        const audio = sourceProject.audioAssets.find((asset) => asset.id === assignedId);
        if (!audio || audio.silent) {
          errors.push(issue('error', 'REAL_AUDIO_REQUIRED', ['resources', requirementId], `${requirement.label} no referencia un AudioAsset real y no silencioso.`, 'Genera o importa el WAV mediante el flujo local autorizado.'));
          return;
        }
        if (!usedAudioRequirements.has(requirementId)) {
          const audioId = `audio:${stableHash(`${planId}:${requirementId}`)}`;
          audioTracks.push(createAudioTrack(audioId, requirement.label, audio, audioTypeFor(requirement.role), sceneStart, localDuration, projectDuration + localDuration, proposal.output.fps, warnings));
          usedAudioRequirements.add(requirementId);
          clips.push({ id: audioId, kind: 'audio', sceneId: proposalScene.id, label: requirement.label, assetId: audio.id, start: sceneStart, end: Math.min(projectDuration + localDuration, sceneStart + (audio.duration ?? localDuration)) });
          addUnique(summary.tracksToCreateOrReuse, audioTypeFor(requirement.role));
          summary.assetReferences += 1;
        }
        return;
      }
      const element = visualElement(planId, proposalScene.id, requirement, resource, entry, sourceProject, localDuration, scene.elements.length + index + 1, warnings);
      if (!element) {
        (requirement.required ? errors : warnings).push(issue(requirement.required ? 'error' : 'warning', 'UNSUPPORTED_VISUAL_RESOURCE', ['resources', requirementId], `${requirement.label} no tiene una entidad visual nativa compatible.`, 'Usa un video, imagen o gráfico importado compatible.'));
        return;
      }
      scene.elements.push(element);
      clips.push({ id: element.id, kind: entry.kind === 'video' ? 'video' : 'image', sceneId: proposalScene.id, label: requirement.label, assetId: assignedId, start: sceneStart, end: sceneStart + element.end, ...(element.sourceStart !== undefined ? { sourceStart: element.sourceStart } : {}), ...(element.sourceEnd !== undefined ? { sourceEnd: element.sourceEnd } : {}) });
      summary.assetReferences += 1;
      addUnique(summary.tracksToCreateOrReuse, entry.kind === 'video' ? 'video' : 'image');
    });
    scene.subtitles = buildSubtitleCues(proposal, manifest, proposalScene.id, localDuration, proposal.output.fps, clips, warnings, errors);
    if (scene.subtitles.length) addUnique(summary.tracksToCreateOrReuse, 'subtitles');
    sceneDrafts.push(scene);
    projectDuration += localDuration;
  });

  summary.expectedDuration = projectDuration;
  summary.clipsToInsert = clips.length;
  if (Math.abs(projectDuration - proposal.output.targetDurationSeconds) > frameDuration(proposal.output.fps)) warnings.push(issue('warning', 'OUTPUT_DURATION_DIFFERS', ['output', 'targetDurationSeconds'], `La suma de escenas (${projectDuration.toFixed(2)} s) difiere de la duración objetivo (${proposal.output.targetDurationSeconds.toFixed(2)} s).`, 'Revisa las duraciones de escena antes de exportar.'));
  const project: Project = { schemaVersion: '0.4.0', id: `project:${planId}`, name: proposal.brief.title, series: 'Director IA', episode: proposal.id, description: proposal.brief.topic, format: proposal.output.format === 'portrait' ? 'vertical' : proposal.output.format, resolution: proposal.output.resolution, fps: proposal.output.fps, duration: projectDuration, scenes: sceneDrafts, characters: structuredClone(sourceProject.characters), objects: structuredClone(sourceProject.objects), assets: structuredClone(sourceProject.assets), mediaAssets: structuredClone(sourceProject.mediaAssets ?? []), audioAssets: structuredClone(sourceProject.audioAssets), voiceProfiles: structuredClone(sourceProject.voiceProfiles), subtitles: sceneDrafts.flatMap((scene) => scene.subtitles), audioTracks, audioMix: structuredClone(sourceProject.audioMix), exportConfig: structuredClone(sourceProject.exportConfig), constitutionArticleIds: structuredClone(sourceProject.constitutionArticleIds), scriptSource: proposal.brief.sourceText, favoriteVoiceIds: structuredClone(sourceProject.favoriteVoiceIds), teleprompterScripts: structuredClone(sourceProject.teleprompterScripts), recordingScenes: structuredClone(sourceProject.recordingScenes), production: { ...(structuredClone(sourceProject.production) ?? { status: 'idea' }), status: 'scripted' }, status: 'editing', createdAt, updatedAt: createdAt };
  const parsed = projectSchema.safeParse(project);
  if (!parsed.success) errors.push(issue('error', 'MATERIALIZED_PROJECT_INVALID', ['project'], 'El proyecto generado no supera el esquema nativo de Polihumanos Studio.', 'Corrige el mapeo antes de aprobar la materialización.'));
  const status: MaterializationStatus = errors.length ? 'blocked' : 'ready';
  return { version: AI_DIRECTOR_MATERIALIZATION_VERSION, id: planId, proposalId: proposal.id, sourceProjectId: sourceProject.id, sourceProjectFingerprint: sourceFingerprint, manifestFingerprint: manifestFp, createdAt, status, project: parsed.success ? parsed.data as Project : project, clips, summary, errors, warnings };
};

export const validateMaterializationPlan = (plan: MaterializationPlan, currentSourceProject?: Project): DirectorValidationIssue[] => {
  const errors = [...plan.errors];
  if (plan.status !== 'ready' || !plan.project) errors.push(issue('error', 'MATERIALIZATION_NOT_READY', ['status'], 'La materialización está bloqueada y no puede aplicarse.', 'Resuelve los errores del preview antes de aprobar.'));
  if (currentSourceProject && plan.sourceProjectFingerprint !== sourceProjectFingerprint(currentSourceProject)) errors.push(issue('error', 'MATERIALIZATION_PLAN_STALE', ['sourceProjectFingerprint'], 'El proyecto fuente cambió después de crear el preview.', 'Vuelve a generar la previsualización antes de aprobar.'));
  if (plan.project) {
    const parsed = projectSchema.safeParse(plan.project);
    if (!parsed.success) errors.push(issue('error', 'MATERIALIZATION_PROJECT_INVALID', ['project'], 'El proyecto destino no cumple el esquema nativo.', 'No lo apliques hasta corregir el adaptador.'));
  }
  return errors;
};

export const createMaterializationApproval = (planId: string, approvedAt = nowIso()): MaterializationApproval => ({ planId, approvalId: `approval:${stableHash(`${planId}:${approvedAt}`)}`, approvedBy: 'user', approvedAt });

export const applyMaterializationPlanToProjects = (projects: Project[], currentProjectId: string, plan: MaterializationPlan, approval?: MaterializationApproval): MaterializationApplyResult => {
  const currentSource = projects.find((project) => project.id === plan.sourceProjectId);
  const errors = validateMaterializationPlan(plan, currentSource);
  if (!currentSource) errors.push(issue('error', 'MATERIALIZATION_SOURCE_NOT_FOUND', ['sourceProjectId'], 'El proyecto fuente del preview ya no existe.', 'Vuelve a abrir la propuesta desde un proyecto disponible.'));
  if (currentProjectId !== plan.sourceProjectId) errors.push(issue('error', 'MATERIALIZATION_TARGET_CHANGED', ['sourceProjectId'], 'El proyecto activo ya no es el proyecto fuente del preview.', 'Vuelve a abrir la propuesta desde el proyecto correcto.'));
  if (!approval || approval.approvedBy !== 'user' || approval.planId !== plan.id) errors.push(issue('error', 'EXPLICIT_APPROVAL_REQUIRED', ['approval'], 'La creación necesita una aprobación explícita del usuario para este plan.', 'Pulsa Crear proyecto editable después de revisar el preview.'));
  if (approval && approval.approvedAt && Number.isNaN(Date.parse(approval.approvedAt))) errors.push(issue('error', 'APPROVAL_TIMESTAMP_INVALID', ['approval', 'approvedAt'], 'La aprobación no tiene una fecha válida.', 'Vuelve a aprobar el preview actual.'));
  if (projects.some((project) => project.id === plan.project?.id)) errors.push(issue('error', 'DUPLICATE_MATERIALIZATION', ['project', 'id'], 'Este proyecto materializado ya existe; no se duplicará.', 'Abre el proyecto existente desde el selector de proyectos.'));
  if (errors.length || !plan.project) return { ok: false, projects, errors };
  return { ok: true, projects: [...projects, plan.project], currentProjectId: plan.project.id, errors: [] };
};

export const isMaterializationPlanCurrent = (plan: MaterializationPlan, sourceProject: Project): boolean => plan.sourceProjectFingerprint === sourceProjectFingerprint(sourceProject);
