import { z } from 'zod';

export const AI_DIRECTOR_CONTRACT_VERSION = '1.0.0' as const;

const idSchema = z.string().min(1);
const nonEmptyTextSchema = z.string().refine((value) => value.trim().length > 0, { message: 'Debe contener texto no vacío.' });
const positiveNumberSchema = z.number().finite().positive();
const nonNegativeNumberSchema = z.number().finite().nonnegative();
const resolutionSchema = z.object({ width: z.number().int().positive(), height: z.number().int().positive() }).strict();

export const directorSourceKindSchema = z.enum(['prompt', 'structured-script', 'project-json', 'external-proposal', 'creative-brief']);
export type DirectorSourceKind = z.infer<typeof directorSourceKindSchema>;

export const directorOriginSchema = z.enum(['manual', 'deterministic', 'imported', 'ai-generated']);
export type DirectorOrigin = z.infer<typeof directorOriginSchema>;

export const directorFormatSchema = z.enum(['vertical', 'horizontal', 'square', 'portrait']);
export type DirectorFormat = z.infer<typeof directorFormatSchema>;

export const directorNarrativeFormatSchema = z.enum(['documentary', 'explainer', 'interview', 'monologue', 'presentation', 'custom']);
export type DirectorNarrativeFormat = z.infer<typeof directorNarrativeFormatSchema>;

export const directorCameraPlanSchema = z.object({
  shot: z.enum(['wide', 'medium', 'close', 'detail', 'overhead', 'custom']),
  movement: z.enum(['static', 'push-in', 'pull-out', 'pan-left', 'pan-right', 'tracking', 'custom']),
  description: nonEmptyTextSchema.optional(),
}).strict();
export type DirectorCameraPlan = z.infer<typeof directorCameraPlanSchema>;

export const creativeBriefSchema = z.object({
  id: idSchema,
  title: nonEmptyTextSchema,
  language: nonEmptyTextSchema,
  topic: nonEmptyTextSchema,
  sourceText: nonEmptyTextSchema,
  sourceKind: directorSourceKindSchema,
  targetDurationSeconds: positiveNumberSchema,
  audience: nonEmptyTextSchema.optional(),
  narrativeFormat: directorNarrativeFormatSchema.optional(),
  visualDirection: nonEmptyTextSchema.optional(),
}).strict();

export type CreativeBrief = z.infer<typeof creativeBriefSchema>;

export const directorOutputFormatSchema = z.object({
  format: directorFormatSchema,
  resolution: resolutionSchema,
  fps: z.number().int().positive(),
  targetDurationSeconds: positiveNumberSchema,
}).strict();

export type DirectorOutputFormat = z.infer<typeof directorOutputFormatSchema>;

export const directorNarrationSegmentSchema = z.object({
  id: idSchema,
  sceneId: idSchema,
  order: z.number().int().nonnegative(),
  speaker: nonEmptyTextSchema,
  text: nonEmptyTextSchema,
}).strict();

export type DirectorNarrationSegment = z.infer<typeof directorNarrationSegmentSchema>;

export const directorSceneProposalSchema = z.object({
  id: idSchema,
  sequence: z.number().int().positive(),
  title: nonEmptyTextSchema,
  setting: z.enum(['office', 'congress', 'street', 'home', 'university', 'park', 'tribunal', 'newsroom']),
  start: nonNegativeNumberSchema,
  end: positiveNumberSchema,
  narrationSegmentIds: z.array(idSchema).min(1),
  assetRequirementIds: z.array(idSchema),
  visualDirection: nonEmptyTextSchema.optional(),
  camera: directorCameraPlanSchema.optional(),
}).strict();

export type DirectorSceneProposal = z.infer<typeof directorSceneProposalSchema>;

export const directorAssetRoleSchema = z.enum([
  'visual',
  'audio',
  'voice',
  'dialogue',
  'ambience',
  'music',
  'sound-effect',
  'subtitle-support',
  'graphic',
]);
export type DirectorAssetRole = z.infer<typeof directorAssetRoleSchema>;

export const directorAssetKindSchema = z.enum(['image', 'video', 'audio', 'voice', 'graphic']);
export type DirectorAssetKind = z.infer<typeof directorAssetKindSchema>;

export const directorAssetSourceSchema = z.enum(['existing-local', 'user-import', 'generated-local', 'provider']);
export type DirectorAssetSource = z.infer<typeof directorAssetSourceSchema>;

export const directorAssetResolutionStrategySchema = z.enum([
  'reuse-existing',
  'manual-import',
  'reference-compatible',
  'request-provider',
  'unresolved',
]);
export type DirectorAssetResolutionStrategy = z.infer<typeof directorAssetResolutionStrategySchema>;

export const directorAssetStatusSchema = z.enum(['available', 'pending', 'missing', 'blocked', 'ready']);
export type DirectorAssetStatus = z.infer<typeof directorAssetStatusSchema>;

export const directorAssetRequirementSchema = z.object({
  id: idSchema,
  label: nonEmptyTextSchema,
  role: directorAssetRoleSchema,
  kind: directorAssetKindSchema,
  required: z.boolean(),
  requestedSource: directorAssetSourceSchema,
  status: directorAssetStatusSchema,
  sceneId: idSchema.optional(),
  resolutionStrategy: directorAssetResolutionStrategySchema.optional(),
  requestedAssetId: idSchema.optional(),
  resolvedAssetId: idSchema.optional(),
  providerId: idSchema.optional(),
  description: nonEmptyTextSchema.optional(),
  expectedMimeTypes: z.array(nonEmptyTextSchema).optional(),
  expectedDurationSeconds: positiveNumberSchema.optional(),
  expectedResolution: resolutionSchema.optional(),
}).strict();

export type DirectorAssetRequirement = z.infer<typeof directorAssetRequirementSchema>;

export const directorSubtitleModeSchema = z.enum(['phrase-duration', 'word-alignment', 'manual']);
export type DirectorSubtitleMode = z.infer<typeof directorSubtitleModeSchema>;

export const directorSubtitleRequirementSchema = z.object({
  id: idSchema,
  mode: directorSubtitleModeSchema,
  sourceNarrationIds: z.array(idSchema).min(1),
  maxLines: z.number().int().min(1).max(2),
  style: z.enum(['dark-box', 'clean', 'highlight']),
  position: z.enum(['top', 'center', 'bottom']),
}).strict();

export type DirectorSubtitleRequirement = z.infer<typeof directorSubtitleRequirementSchema>;

export const directorTransitionRequirementSchema = z.object({
  id: idSchema,
  sceneId: idSchema,
  type: z.enum(['cut', 'fade', 'slide', 'wipe', 'dissolve', 'fade-black', 'fade-from-black']),
  duration: nonNegativeNumberSchema,
}).strict();

export type DirectorTransitionRequirement = z.infer<typeof directorTransitionRequirementSchema>;

export const providerCapabilityKindSchema = z.enum([
  'script-generation',
  'scene-planning',
  'image-generation',
  'video-generation',
  'text-to-speech',
  'subtitle-generation',
]);
export type ProviderCapabilityKind = z.infer<typeof providerCapabilityKindSchema>;

export const providerCapabilitySchema = z.object({
  id: idSchema,
  label: nonEmptyTextSchema,
  mode: z.enum(['deterministic', 'local', 'cloud']),
  locality: z.enum(['local', 'browser-permission', 'remote']),
  installed: z.boolean(),
  supports: z.array(providerCapabilityKindSchema).min(1),
  requiresPermission: z.boolean(),
  status: z.enum(['available', 'offline', 'not-installed', 'blocked']),
  model: idSchema.optional(),
}).strict();

export type ProviderCapability = z.infer<typeof providerCapabilitySchema>;

export const generationProvenanceSchema = z.object({
  id: idSchema,
  origin: directorOriginSchema,
  source: nonEmptyTextSchema,
  inputHash: idSchema,
  providerId: idSchema.optional(),
  parser: idSchema.optional(),
  createdAt: z.string().datetime().optional(),
  notes: z.string().optional(),
}).strict();

export type GenerationProvenance = z.infer<typeof generationProvenanceSchema>;

export const directorPlanProposalSchema = z.object({
  contractVersion: z.literal(AI_DIRECTOR_CONTRACT_VERSION),
  id: idSchema,
  brief: creativeBriefSchema,
  output: directorOutputFormatSchema,
  scenes: z.array(directorSceneProposalSchema).min(1),
  narration: z.array(directorNarrationSegmentSchema).min(1),
  assetRequirements: z.array(directorAssetRequirementSchema),
  subtitleRequirement: directorSubtitleRequirementSchema,
  transitions: z.array(directorTransitionRequirementSchema),
  providers: z.array(providerCapabilitySchema),
  provenance: z.array(generationProvenanceSchema).min(1),
  createdAt: z.string().datetime().optional(),
}).strict();

export type DirectorPlanProposal = z.infer<typeof directorPlanProposalSchema>;

export type DirectorValidationSeverity = 'error' | 'warning';

export interface DirectorValidationIssue {
  severity: DirectorValidationSeverity;
  code: string;
  path: Array<string | number>;
  message: string;
  action?: string;
}

export interface DirectorValidationResult<T> {
  ok: boolean;
  errors: DirectorValidationIssue[];
  warnings: DirectorValidationIssue[];
  value?: T;
}
