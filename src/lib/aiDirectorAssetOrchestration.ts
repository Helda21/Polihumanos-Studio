import { z } from 'zod';
import type { AudioAsset, ImportedAsset, MediaAsset, Project } from '../types/project';
import {
  directorAssetResolutionStrategySchema,
  directorAssetRequirementSchema,
  generationProvenanceSchema,
  providerCapabilitySchema,
  type DirectorAssetKind,
  type DirectorAssetRequirement,
  type DirectorAssetResolutionStrategy,
  type DirectorAssetRole,
  type DirectorPlanProposal,
  type DirectorValidationIssue,
  type GenerationProvenance,
  type ProviderCapability,
} from './aiDirectorContracts';
import { validateDirectorProposal } from './aiDirectorValidation';

export const AI_DIRECTOR_MULTIMEDIA_MANIFEST_VERSION = '1.0.0' as const;

export const assetLifecycleStatusSchema = z.enum([
  'pending',
  'awaiting-assignment',
  'awaiting-provider',
  'queued',
  'processing',
  'ready',
  'failed',
  'cancelled',
]);
export type AssetLifecycleStatus = z.infer<typeof assetLifecycleStatusSchema>;

export const assetResolutionStrategySchema = directorAssetResolutionStrategySchema;
export type AssetResolutionStrategy = DirectorAssetResolutionStrategy;

export const directorCatalogKindSchema = z.enum(['image', 'video', 'audio', 'voice', 'graphic', 'voice-profile']);
export type DirectorCatalogKind = z.infer<typeof directorCatalogKindSchema>;

export const directorCatalogSourceSchema = z.enum(['imported-library', 'media-vault', 'audio-library', 'voice-profile']);
export type DirectorCatalogSource = z.infer<typeof directorCatalogSourceSchema>;

export interface DirectorAssetCatalogEntry {
  id: string;
  name: string;
  kind: DirectorCatalogKind;
  source: DirectorCatalogSource;
  status: 'available' | 'missing' | 'unsupported' | 'processing' | 'error';
  mimeType?: string;
  sizeBytes?: number;
  durationSeconds?: number;
  width?: number;
  height?: number;
  sha256?: string;
  originalFileName?: string;
  audioSilent?: boolean;
  language?: string;
  voiceProfileId?: string;
  providerId?: string;
}

const catalogMetadataSchema = z.object({
  name: z.string().min(1),
  kind: directorCatalogKindSchema,
  mimeType: z.string().optional(),
  sizeBytes: z.number().nonnegative().optional(),
  durationSeconds: z.number().nonnegative().optional(),
  width: z.number().int().positive().optional(),
  height: z.number().int().positive().optional(),
  sha256: z.string().optional(),
  originalFileName: z.string().optional(),
}).strict();

const provenanceSchema = z.object({
  origin: z.enum(['existing-local', 'manual-import', 'provider-request', 'voice-profile', 'unresolved']),
  source: z.string().min(1),
  providerId: z.string().optional(),
}).strict();

const resourceAssignmentSchema = z.object({
  id: z.string().min(1),
  requirementId: z.string().min(1),
  sceneId: z.string().min(1).optional(),
  lifecycle: assetLifecycleStatusSchema,
  resolutionStrategy: assetResolutionStrategySchema,
  assignedAssetId: z.string().min(1).optional(),
  assignedVoiceProfileId: z.string().min(1).optional(),
  metadata: catalogMetadataSchema.optional(),
  provenance: provenanceSchema,
  error: z.string().optional(),
  lastFailureAt: z.string().datetime().optional(),
}).strict();

const narrationAssignmentSchema = z.object({
  id: z.string().min(1),
  narrationId: z.string().min(1),
  sceneId: z.string().min(1),
  speaker: z.string().min(1),
  text: z.string().min(1),
  language: z.string().min(1),
  lifecycle: assetLifecycleStatusSchema,
  voiceProfileId: z.string().min(1).optional(),
  audioAssetId: z.string().min(1).optional(),
  requestedDurationSeconds: z.number().positive().optional(),
  audioDurationSeconds: z.number().positive().optional(),
  timingBasis: z.enum(['estimated', 'imported', 'verified']),
  alignmentVerified: z.boolean(),
  provenance: provenanceSchema,
  error: z.string().optional(),
}).strict();

const subtitleTimingSchema = z.object({
  requirementId: z.string().min(1),
  sourceNarrationIds: z.array(z.string().min(1)).min(1),
  mode: z.enum(['phrase-duration', 'word-alignment', 'manual']),
  timingBasis: z.enum(['estimated', 'imported', 'verified']),
  verifiedAgainstAudio: z.boolean(),
  maxLines: z.number().int().min(1).max(2),
  style: z.enum(['dark-box', 'clean', 'highlight']),
  position: z.enum(['top', 'center', 'bottom']),
}).strict();

const manifestIssueSchema = z.object({
  severity: z.enum(['error', 'warning']),
  code: z.string().min(1),
  path: z.array(z.union([z.string(), z.number()])),
  message: z.string().min(1),
  action: z.string().optional(),
}).strict();

export const multimediaManifestSchema = z.object({
  manifestVersion: z.literal(AI_DIRECTOR_MULTIMEDIA_MANIFEST_VERSION),
  proposalId: z.string().min(1),
  generatedAt: z.string().datetime(),
  scenes: z.array(z.object({ sceneId: z.string().min(1), requirementIds: z.array(z.string().min(1)) }).strict()),
  requirements: z.array(directorAssetRequirementSchema),
  resources: z.array(resourceAssignmentSchema),
  narration: z.array(narrationAssignmentSchema),
  subtitles: subtitleTimingSchema,
  providers: z.array(providerCapabilitySchema),
  provenance: z.array(generationProvenanceSchema),
  unresolvedDependencies: z.array(z.string()),
  errors: z.array(manifestIssueSchema),
  warnings: z.array(manifestIssueSchema),
}).strict();

export interface DirectorMultimediaManifest {
  manifestVersion: typeof AI_DIRECTOR_MULTIMEDIA_MANIFEST_VERSION;
  proposalId: string;
  generatedAt: string;
  scenes: Array<{ sceneId: string; requirementIds: string[] }>;
  requirements: DirectorAssetRequirement[];
  resources: ResourceAssignment[];
  narration: NarrationAssignment[];
  subtitles: SubtitleTimingPlan;
  providers: ProviderCapability[];
  provenance: GenerationProvenance[];
  unresolvedDependencies: string[];
  errors: DirectorValidationIssue[];
  warnings: DirectorValidationIssue[];
}

export type ResourceAssignment = z.infer<typeof resourceAssignmentSchema>;
export type NarrationAssignment = z.infer<typeof narrationAssignmentSchema>;
export type SubtitleTimingPlan = z.infer<typeof subtitleTimingSchema>;

export interface MultimediaManifestValidationResult {
  ok: boolean;
  manifest?: DirectorMultimediaManifest;
  errors: DirectorValidationIssue[];
  warnings: DirectorValidationIssue[];
}

export interface CompatibilityResult {
  compatible: boolean;
  reasons: string[];
}

export interface OrchestrationResult {
  manifest: DirectorMultimediaManifest;
  changed: boolean;
  warnings: string[];
}

const nowIso = () => new Date().toISOString();
const resourceId = (requirementId: string) => `resource:${requirementId}`;
const narrationAssignmentId = (narrationId: string) => `narration-assignment:${narrationId}`;

const mapImportedKind = (asset: ImportedAsset): DirectorCatalogKind => asset.category === 'illustration' ? 'graphic' : 'image';
const mapMediaStatus = (asset: MediaAsset): DirectorAssetCatalogEntry['status'] => asset.status === 'ready' ? 'available' : asset.status;
const mapAudioStatus = (asset: AudioAsset): DirectorAssetCatalogEntry['status'] => asset.silent ? 'error' : 'available';

export const buildDirectorAssetCatalog = (project: Project): DirectorAssetCatalogEntry[] => {
  const imported = project.assets.map((asset): DirectorAssetCatalogEntry => ({
    id: asset.id,
    name: asset.name,
    kind: mapImportedKind(asset),
    source: 'imported-library',
    status: 'available',
    mimeType: asset.mimeType,
    sizeBytes: asset.sizeBytes,
    width: asset.width,
    height: asset.height,
    sha256: asset.sha256,
    originalFileName: asset.originalFileName,
  }));
  const media = (project.mediaAssets ?? []).map((asset): DirectorAssetCatalogEntry => ({
    id: asset.id,
    name: asset.name,
    kind: asset.kind,
    source: 'media-vault',
    status: mapMediaStatus(asset),
    mimeType: asset.mimeType,
    sizeBytes: asset.sizeBytes,
    durationSeconds: asset.duration,
    width: asset.width,
    height: asset.height,
    sha256: asset.sha256,
    originalFileName: asset.originalFileName,
  }));
  const audio = project.audioAssets.map((asset): DirectorAssetCatalogEntry => ({
    id: asset.id,
    name: asset.name,
    kind: asset.kind === 'voice' ? 'voice' : 'audio',
    source: 'audio-library',
    status: mapAudioStatus(asset),
    mimeType: asset.mimeType,
    sizeBytes: asset.sizeBytes,
    durationSeconds: asset.duration,
    sha256: asset.sha256,
    originalFileName: asset.originalFileName,
    audioSilent: asset.silent,
    voiceProfileId: asset.voiceProfileId,
    providerId: asset.provider,
  }));
  const profiles = project.voiceProfiles.map((profile): DirectorAssetCatalogEntry => ({
    id: profile.id,
    name: profile.name,
    kind: 'voice-profile',
    source: 'voice-profile',
    status: 'available',
    language: profile.language,
    voiceProfileId: profile.id,
    providerId: profile.provider,
  }));
  return [...imported, ...media, ...audio, ...profiles];
};

const expectedKindsFor = (requirement: Pick<DirectorAssetRequirement, 'role' | 'kind'>): DirectorCatalogKind[] => {
  if (requirement.kind === 'image') return ['image', 'graphic'];
  if (requirement.kind === 'graphic') return ['graphic', 'image'];
  if (requirement.kind === 'video') return ['video'];
  if (requirement.kind === 'voice' || requirement.role === 'voice' || requirement.role === 'dialogue') return ['voice', 'voice-profile'];
  return ['audio'];
};

export const isCatalogEntryCompatible = (requirement: DirectorAssetRequirement, entry: DirectorAssetCatalogEntry): CompatibilityResult => {
  const reasons: string[] = [];
  if (!expectedKindsFor(requirement).includes(entry.kind)) reasons.push(`tipo incompatible: se esperaba ${expectedKindsFor(requirement).join(' o ')}`);
  if (entry.status !== 'available') reasons.push(`recurso no disponible: ${entry.status}`);
  if (entry.kind === 'voice' && entry.audioSilent) reasons.push('la voz local está marcada como silenciosa');
  if (requirement.expectedMimeTypes?.length && entry.mimeType && !requirement.expectedMimeTypes.includes(entry.mimeType)) reasons.push(`MIME incompatible: ${entry.mimeType}`);
  if (requirement.expectedDurationSeconds && entry.durationSeconds && entry.durationSeconds + .001 < requirement.expectedDurationSeconds) reasons.push('duración inferior a la solicitada');
  if (requirement.expectedResolution && entry.width && entry.height && (entry.width < requirement.expectedResolution.width || entry.height < requirement.expectedResolution.height)) reasons.push('resolución inferior a la solicitada');
  return { compatible: reasons.length === 0, reasons };
};

const issue = (severity: 'error' | 'warning', code: string, path: Array<string | number>, message: string, action: string): DirectorValidationIssue => ({ severity, code, path, message, action });

const entryMetadata = (entry: DirectorAssetCatalogEntry): z.infer<typeof catalogMetadataSchema> => ({
  name: entry.name,
  kind: entry.kind,
  ...(entry.mimeType ? { mimeType: entry.mimeType } : {}),
  ...(entry.sizeBytes !== undefined ? { sizeBytes: entry.sizeBytes } : {}),
  ...(entry.durationSeconds !== undefined ? { durationSeconds: entry.durationSeconds } : {}),
  ...(entry.width !== undefined ? { width: entry.width } : {}),
  ...(entry.height !== undefined ? { height: entry.height } : {}),
  ...(entry.sha256 ? { sha256: entry.sha256 } : {}),
  ...(entry.originalFileName ? { originalFileName: entry.originalFileName } : {}),
});

const requirementInitialAssignment = (requirement: DirectorAssetRequirement, catalog: DirectorAssetCatalogEntry[], errors: DirectorValidationIssue[], warnings: DirectorValidationIssue[]): ResourceAssignment => {
  const explicitId = requirement.resolvedAssetId ?? requirement.requestedAssetId;
  const explicit = explicitId ? catalog.find((entry) => entry.id === explicitId) : undefined;
  if (explicitId && !explicit) {
    const message = `No se encontró el recurso local ${explicitId} para ${requirement.id}.`;
    (requirement.required ? errors : warnings).push(issue(requirement.required ? 'error' : 'warning', 'DIRECTOR_ASSET_REFERENCE_NOT_FOUND', ['assetRequirements', requirement.id], message, 'Importa o selecciona un recurso compatible; no se generará automáticamente.'));
    return {
      id: resourceId(requirement.id), requirementId: requirement.id, ...(requirement.sceneId ? { sceneId: requirement.sceneId } : {}), lifecycle: 'failed', resolutionStrategy: 'unresolved', provenance: { origin: 'unresolved', source: `catalog:${explicitId}` }, error: message,
    };
  }
  if (explicit) {
    const compatibility = isCatalogEntryCompatible(requirement, explicit);
    if (!compatibility.compatible) {
      const message = `El recurso ${explicit.name} no es compatible: ${compatibility.reasons.join('; ')}.`;
      (requirement.required ? errors : warnings).push(issue(requirement.required ? 'error' : 'warning', 'DIRECTOR_ASSET_INCOMPATIBLE', ['assetRequirements', requirement.id], message, 'Selecciona un recurso de tipo, formato, duración y resolución compatibles.'));
      return {
        id: resourceId(requirement.id), requirementId: requirement.id, ...(requirement.sceneId ? { sceneId: requirement.sceneId } : {}), lifecycle: 'failed', resolutionStrategy: 'unresolved', assignedAssetId: explicit.id, metadata: entryMetadata(explicit), provenance: { origin: 'unresolved', source: `catalog:${explicit.id}` }, error: message,
      };
    }
    return {
      id: resourceId(requirement.id), requirementId: requirement.id, ...(requirement.sceneId ? { sceneId: requirement.sceneId } : {}), lifecycle: 'ready', resolutionStrategy: 'reuse-existing', assignedAssetId: explicit.id, ...(explicit.kind === 'voice-profile' ? { assignedVoiceProfileId: explicit.voiceProfileId } : {}), metadata: entryMetadata(explicit), provenance: { origin: explicit.source === 'voice-profile' ? 'voice-profile' : 'existing-local', source: `${explicit.source}:${explicit.id}`, ...(explicit.providerId ? { providerId: explicit.providerId } : {}) },
    };
  }
  if (requirement.requestedSource === 'provider' || requirement.requestedSource === 'generated-local') {
    const provider = requirement.providerId ? 'provider:' + requirement.providerId : 'provider:unresolved';
    if (requirement.required) errors.push(issue('error', 'DIRECTOR_ASSET_PROVIDER_PENDING', ['assetRequirements', requirement.id], `El recurso requerido ${requirement.label} necesita un proveedor y no se ha iniciado ningún trabajo.`, 'Revisa la disponibilidad del proveedor y solicita la generación de forma explícita.'));
    else warnings.push(issue('warning', 'DIRECTOR_ASSET_PROVIDER_PENDING', ['assetRequirements', requirement.id], `El recurso opcional ${requirement.label} espera un proveedor.`, 'Puedes continuar con un placeholder o solicitarlo después.'));
    return { id: resourceId(requirement.id), requirementId: requirement.id, ...(requirement.sceneId ? { sceneId: requirement.sceneId } : {}), lifecycle: 'awaiting-provider', resolutionStrategy: 'request-provider', provenance: { origin: 'provider-request', source: provider, ...(requirement.providerId ? { providerId: requirement.providerId } : {}) } };
  }
  if (requirement.requestedSource === 'user-import') return { id: resourceId(requirement.id), requirementId: requirement.id, ...(requirement.sceneId ? { sceneId: requirement.sceneId } : {}), lifecycle: 'awaiting-assignment', resolutionStrategy: 'manual-import', provenance: { origin: 'unresolved', source: 'manual-import' } };
  warnings.push(issue('warning', 'DIRECTOR_ASSET_ASSIGNMENT_PENDING', ['assetRequirements', requirement.id], `El recurso ${requirement.label} no tiene una asignación local.`, 'Selecciona un recurso compatible desde la biblioteca o importa uno mediante la acción explícita.'));
  return { id: resourceId(requirement.id), requirementId: requirement.id, ...(requirement.sceneId ? { sceneId: requirement.sceneId } : {}), lifecycle: 'awaiting-assignment', resolutionStrategy: 'unresolved', provenance: { origin: 'unresolved', source: 'catalog' } };
};

const estimateNarrationDuration = (text: string): number => Math.max(1, Math.round((text.trim().split(/\s+/).filter(Boolean).length / 2.5 + 0.6) * 100) / 100);

const narrationAssignment = (segment: DirectorPlanProposal['narration'][number], proposal: DirectorPlanProposal, resources: ResourceAssignment[]): NarrationAssignment => {
  const matchingRequirement = proposal.assetRequirements.find((requirement) => requirement.sceneId === segment.sceneId && (requirement.role === 'voice' || requirement.role === 'dialogue' || requirement.kind === 'voice'));
  const resource = matchingRequirement ? resources.find((item) => item.requirementId === matchingRequirement.id) : undefined;
  const ready = resource?.lifecycle === 'ready';
  return {
    id: narrationAssignmentId(segment.id), narrationId: segment.id, sceneId: segment.sceneId, speaker: segment.speaker, text: segment.text, language: proposal.brief.language, lifecycle: ready ? 'ready' : resource?.lifecycle === 'awaiting-provider' ? 'awaiting-provider' : 'awaiting-assignment', ...(resource?.assignedVoiceProfileId ? { voiceProfileId: resource.assignedVoiceProfileId } : {}), ...(resource?.assignedAssetId && resource.metadata?.kind === 'voice' ? { audioAssetId: resource.assignedAssetId } : {}), requestedDurationSeconds: estimateNarrationDuration(segment.text), timingBasis: 'estimated', alignmentVerified: false, provenance: ready ? resource.provenance : { origin: 'unresolved', source: 'narration' },
  };
};

export const createMultimediaManifest = (proposal: DirectorPlanProposal, catalog: DirectorAssetCatalogEntry[], generatedAt = nowIso()): MultimediaManifestValidationResult => {
  const proposalValidation = validateDirectorProposal(proposal);
  const readinessOnlyCodes = new Set(['ASSET_RESOLUTION_MISSING', 'ASSET_REQUEST_REFERENCE_MISSING', 'REQUIRED_ASSET_UNAVAILABLE', 'OPTIONAL_ASSET_UNAVAILABLE', 'REQUIRED_PROVIDER_UNAVAILABLE', 'OPTIONAL_PROVIDER_UNAVAILABLE']);
  const blockingProposalErrors = proposalValidation.errors.filter((item) => !readinessOnlyCodes.has(item.code));
  if (blockingProposalErrors.length > 0 || !proposalValidation.value) return { ok: false, errors: proposalValidation.errors, warnings: proposalValidation.warnings };
  const errors = [...proposalValidation.errors];
  const warnings = [...proposalValidation.warnings];
  const resources = proposal.assetRequirements.map((requirement) => requirementInitialAssignment(requirement, catalog, errors, warnings));
  const narration = proposal.narration.map((segment) => narrationAssignment(segment, proposal, resources));
  const unresolvedDependencies = resources.filter((resource) => resource.lifecycle !== 'ready').map((resource) => resource.requirementId);
  const manifest: DirectorMultimediaManifest = {
    manifestVersion: AI_DIRECTOR_MULTIMEDIA_MANIFEST_VERSION,
    proposalId: proposal.id,
    generatedAt,
    scenes: proposal.scenes.map((scene) => ({ sceneId: scene.id, requirementIds: [...scene.assetRequirementIds] })),
    requirements: proposal.assetRequirements,
    resources,
    narration,
    subtitles: { requirementId: proposal.subtitleRequirement.id, sourceNarrationIds: [...proposal.subtitleRequirement.sourceNarrationIds], mode: proposal.subtitleRequirement.mode, timingBasis: 'estimated', verifiedAgainstAudio: false, maxLines: proposal.subtitleRequirement.maxLines, style: proposal.subtitleRequirement.style, position: proposal.subtitleRequirement.position },
    providers: proposal.providers,
    provenance: proposal.provenance,
    unresolvedDependencies,
    errors,
    warnings,
  };
  const validation = validateMultimediaManifest(manifest);
  return { ok: validation.ok && errors.length === 0, manifest, errors: [...errors, ...validation.errors], warnings: [...warnings, ...validation.warnings] };
};

export const validateMultimediaManifest = (input: unknown): MultimediaManifestValidationResult => {
  const parsed = multimediaManifestSchema.safeParse(input);
  if (!parsed.success) return { ok: false, errors: parsed.error.issues.map((item) => issue('error', 'MULTIMEDIA_MANIFEST_INVALID', item.path.map((part) => typeof part === 'number' ? part : String(part)), item.message, 'Corrige el manifiesto antes de usarlo.')), warnings: [] };
  const value = parsed.data as DirectorMultimediaManifest;
  const errors: DirectorValidationIssue[] = [];
  const warnings: DirectorValidationIssue[] = [];
  const requirements = new Set(value.requirements.map((item) => item.id));
  const resources = new Map<string, ResourceAssignment>();
  value.resources.forEach((resource, index) => {
    if (!requirements.has(resource.requirementId)) errors.push(issue('error', 'MANIFEST_RESOURCE_REFERENCE_INVALID', ['resources', index, 'requirementId'], `El recurso ${resource.id} referencia un requisito inexistente.`, 'Conserva solo asignaciones pertenecientes a requirements.'));
    if (resources.has(resource.requirementId)) errors.push(issue('error', 'MANIFEST_DUPLICATE_RESOURCE', ['resources', index, 'requirementId'], `Hay más de una asignación para ${resource.requirementId}.`, 'Usa una sola asignación por requisito.'));
    resources.set(resource.requirementId, resource);
    if (resource.lifecycle === 'ready' && !resource.assignedAssetId && !resource.assignedVoiceProfileId) errors.push(issue('error', 'MANIFEST_READY_WITHOUT_ASSIGNMENT', ['resources', index], `La asignación ${resource.id} está lista sin asset ni perfil de voz.`, 'Asigna una referencia estable o cambia el estado.'));
  });
  value.requirements.forEach((requirement, index) => {
    if (!resources.has(requirement.id)) errors.push(issue('error', 'MANIFEST_REQUIREMENT_WITHOUT_RESOURCE', ['requirements', index, 'id'], `El requisito ${requirement.id} no tiene asignación.`, 'Crea una asignación explícita aunque permanezca pendiente.'));
    if (requirement.required && !resources.get(requirement.id)?.lifecycle.match(/ready/)) errors.push(issue('error', 'MANIFEST_REQUIRED_RESOURCE_UNRESOLVED', ['requirements', index, 'id'], `El requisito requerido ${requirement.id} aún no está listo.`, 'Resuelve el recurso antes de renderizar.'));
  });
  const narrationIds = new Set(value.narration.map((item) => item.narrationId));
  value.subtitles.sourceNarrationIds.forEach((id, index) => { if (!narrationIds.has(id)) errors.push(issue('error', 'MANIFEST_SUBTITLE_NARRATION_INVALID', ['subtitles', 'sourceNarrationIds', index], `El subtítulo referencia una narración inexistente: ${id}.`, 'Conserva la referencia original de la propuesta.')); });
  if (value.subtitles.timingBasis === 'verified' && !value.subtitles.verifiedAgainstAudio) errors.push(issue('error', 'MANIFEST_SUBTITLE_VERIFICATION_INVALID', ['subtitles'], 'Un subtítulo no puede declararse verificado sin audio de referencia.', 'Usa timingBasis=estimated o importa evidencia real.'));
  return { ok: errors.length === 0, manifest: value, errors, warnings };
};

const cloneManifest = (manifest: DirectorMultimediaManifest): DirectorMultimediaManifest => structuredClone(manifest);

export const transitionAssetLifecycle = (assignment: ResourceAssignment, next: AssetLifecycleStatus): { ok: boolean; assignment: ResourceAssignment; error?: string } => {
  const allowed: Record<AssetLifecycleStatus, AssetLifecycleStatus[]> = {
    pending: ['awaiting-assignment', 'awaiting-provider', 'cancelled'],
    'awaiting-assignment': ['queued', 'ready', 'cancelled'],
    'awaiting-provider': ['queued', 'cancelled'],
    queued: ['processing', 'cancelled'],
    processing: ['ready', 'failed', 'cancelled'],
    ready: ['awaiting-assignment', 'cancelled'],
    failed: ['awaiting-assignment', 'awaiting-provider', 'queued', 'cancelled'],
    cancelled: ['awaiting-assignment', 'awaiting-provider', 'queued'],
  };
  if (assignment.lifecycle === next) return { ok: true, assignment: { ...assignment } };
  if (!allowed[assignment.lifecycle].includes(next)) return { ok: false, assignment, error: `Transición no permitida: ${assignment.lifecycle} → ${next}.` };
  return { ok: true, assignment: { ...assignment, lifecycle: next, ...(next === 'ready' ? { error: undefined } : {}) } };
};

export const assignExistingAsset = (manifest: DirectorMultimediaManifest, requirementId: string, entry: DirectorAssetCatalogEntry): OrchestrationResult => {
  const next = cloneManifest(manifest);
  const requirement = next.requirements.find((item) => item.id === requirementId);
  const resource = next.resources.find((item) => item.requirementId === requirementId);
  if (!requirement || !resource) return { manifest, changed: false, warnings: [`No existe el requisito ${requirementId}.`] };
  const compatibility = isCatalogEntryCompatible(requirement, entry);
  if (!compatibility.compatible) return { manifest, changed: false, warnings: [`No se puede asignar ${entry.name}: ${compatibility.reasons.join('; ')}.`] };
  resource.lifecycle = 'ready';
  resource.resolutionStrategy = entry.source === 'voice-profile' ? 'reference-compatible' : 'reuse-existing';
  resource.assignedAssetId = entry.id;
  if (entry.voiceProfileId) resource.assignedVoiceProfileId = entry.voiceProfileId;
  resource.metadata = entryMetadata(entry);
  resource.provenance = { origin: entry.source === 'voice-profile' ? 'voice-profile' : 'existing-local', source: `${entry.source}:${entry.id}`, ...(entry.providerId ? { providerId: entry.providerId } : {}) };
  delete resource.error;
  next.unresolvedDependencies = next.resources.filter((item) => item.lifecycle !== 'ready').map((item) => item.requirementId);
  next.errors = next.errors.filter((item) => !(item.path.join('.') === `assetRequirements.${requirementId}` || item.message.includes(requirementId)));
  next.warnings = next.warnings.filter((item) => !(item.path.join('.') === `assetRequirements.${requirementId}` || item.message.includes(requirementId)));
  next.narration = next.narration.map((item) => item.sceneId === resource.sceneId && (entry.kind === 'voice' || entry.kind === 'voice-profile') ? { ...item, lifecycle: 'ready' as const, ...(entry.voiceProfileId ? { voiceProfileId: entry.voiceProfileId } : {}), ...(entry.kind === 'voice' ? { audioAssetId: entry.id } : {}), provenance: resource.provenance } : item);
  return { manifest: next, changed: true, warnings: [] };
};

export const removeAssetAssignment = (manifest: DirectorMultimediaManifest, requirementId: string): OrchestrationResult => {
  const next = cloneManifest(manifest);
  const resource = next.resources.find((item) => item.requirementId === requirementId);
  if (!resource) return { manifest, changed: false, warnings: [`No existe el requisito ${requirementId}.`] };
  resource.lifecycle = 'awaiting-assignment';
  resource.resolutionStrategy = 'unresolved';
  delete resource.assignedAssetId;
  delete resource.assignedVoiceProfileId;
  delete resource.metadata;
  resource.provenance = { origin: 'unresolved', source: 'catalog' };
  delete resource.error;
  next.unresolvedDependencies = next.resources.filter((item) => item.lifecycle !== 'ready').map((item) => item.requirementId);
  next.narration = next.narration.map((item) => item.sceneId === resource.sceneId ? { ...item, lifecycle: 'awaiting-assignment' as const, voiceProfileId: undefined, audioAssetId: undefined, provenance: { origin: 'unresolved' as const, source: 'narration' } } : item);
  return { manifest: next, changed: true, warnings: [] };
};

export const assignNarrationVoiceProfile = (manifest: DirectorMultimediaManifest, narrationId: string, entry: DirectorAssetCatalogEntry): OrchestrationResult => {
  const next = cloneManifest(manifest);
  const narration = next.narration.find((item) => item.narrationId === narrationId);
  if (!narration) return { manifest, changed: false, warnings: [`No existe la narración ${narrationId}.`] };
  if (entry.kind !== 'voice-profile' || entry.status !== 'available' || !entry.voiceProfileId) return { manifest, changed: false, warnings: ['Selecciona un perfil de voz local compatible.'] };
  narration.lifecycle = 'awaiting-provider';
  narration.voiceProfileId = entry.voiceProfileId;
  delete narration.audioAssetId;
  narration.provenance = { origin: 'voice-profile', source: `voice-profile:${entry.voiceProfileId}`, ...(entry.providerId ? { providerId: entry.providerId } : {}) };
  next.unresolvedDependencies = Array.from(new Set([...next.unresolvedDependencies.filter((item) => item !== `narration:${narrationId}`), `narration:${narrationId}`]));
  return { manifest: next, changed: true, warnings: [] };
};

export const removeNarrationVoiceProfile = (manifest: DirectorMultimediaManifest, narrationId: string): OrchestrationResult => {
  const next = cloneManifest(manifest);
  const narration = next.narration.find((item) => item.narrationId === narrationId);
  if (!narration) return { manifest, changed: false, warnings: [`No existe la narración ${narrationId}.`] };
  narration.lifecycle = 'awaiting-assignment';
  delete narration.voiceProfileId;
  delete narration.audioAssetId;
  narration.provenance = { origin: 'unresolved', source: 'narration' };
  next.unresolvedDependencies = next.unresolvedDependencies.filter((item) => item !== `narration:${narrationId}`);
  return { manifest: next, changed: true, warnings: [] };
};

export const requestProviderAssignment = (manifest: DirectorMultimediaManifest, requirementId: string): OrchestrationResult => {
  const next = cloneManifest(manifest);
  const resource = next.resources.find((item) => item.requirementId === requirementId);
  if (!resource) return { manifest, changed: false, warnings: [`No existe el requisito ${requirementId}.`] };
  if (resource.lifecycle === 'queued' || resource.lifecycle === 'processing' || resource.lifecycle === 'awaiting-provider') return { manifest: next, changed: false, warnings: ['Ya existe una solicitud para este recurso; no se duplicó ningún trabajo.'] };
  const transition = transitionAssetLifecycle(resource, 'awaiting-provider');
  if (!transition.ok) return { manifest, changed: false, warnings: [transition.error ?? 'No se pudo preparar la solicitud.'] };
  Object.assign(resource, transition.assignment, { resolutionStrategy: 'request-provider' as const, provenance: { origin: 'provider-request' as const, source: resource.provenance.source, ...(resource.provenance.providerId ? { providerId: resource.provenance.providerId } : {}) } });
  next.unresolvedDependencies = next.resources.filter((item) => item.lifecycle !== 'ready').map((item) => item.requirementId);
  return { manifest: next, changed: true, warnings: [] };
};

export const cancelAssetAssignment = (manifest: DirectorMultimediaManifest, requirementId: string): OrchestrationResult => {
  const next = cloneManifest(manifest);
  const resource = next.resources.find((item) => item.requirementId === requirementId);
  if (!resource) return { manifest, changed: false, warnings: [`No existe el requisito ${requirementId}.`] };
  const transition = transitionAssetLifecycle(resource, 'cancelled');
  if (!transition.ok) return { manifest, changed: false, warnings: [transition.error ?? 'No se pudo cancelar.'] };
  Object.assign(resource, transition.assignment);
  next.unresolvedDependencies = next.resources.filter((item) => item.lifecycle !== 'ready').map((item) => item.requirementId);
  return { manifest: next, changed: true, warnings: [] };
};

export const retryAssetAssignment = (manifest: DirectorMultimediaManifest, requirementId: string): OrchestrationResult => {
  const next = cloneManifest(manifest);
  const resource = next.resources.find((item) => item.requirementId === requirementId);
  if (!resource) return { manifest, changed: false, warnings: [`No existe el requisito ${requirementId}.`] };
  const target = resource.resolutionStrategy === 'request-provider' ? 'awaiting-provider' : 'awaiting-assignment';
  const transition = transitionAssetLifecycle(resource, target);
  if (!transition.ok) return { manifest, changed: false, warnings: [transition.error ?? 'No se pudo reintentar.'] };
  Object.assign(resource, transition.assignment);
  delete resource.error;
  return { manifest: next, changed: true, warnings: [] };
};

export const assetLifecycleLabel: Record<AssetLifecycleStatus, string> = {
  pending: 'Pendiente',
  'awaiting-assignment': 'Esperando asignación',
  'awaiting-provider': 'Esperando proveedor',
  queued: 'En cola',
  processing: 'Procesando',
  ready: 'Listo',
  failed: 'Falló',
  cancelled: 'Cancelado',
};

export const assetRoleLabel: Record<DirectorAssetRole, string> = {
  visual: 'Visual', audio: 'Audio', voice: 'Voz', dialogue: 'Diálogo', ambience: 'Ambiente', music: 'Música', 'sound-effect': 'Efecto', 'subtitle-support': 'Apoyo de subtítulos', graphic: 'Gráfico',
};

export const assetKindLabel: Record<DirectorAssetKind, string> = { image: 'Imagen', video: 'Video', audio: 'Audio', voice: 'Voz', graphic: 'Gráfico' };
