import { describe, expect, it } from 'vitest';
import { demoProject } from '../data/demoProject';
import type { AudioAsset, ImportedAsset, MediaAsset, Project } from '../types/project';
import { adaptStructuredScriptToProposal } from './aiDirectorAdapter';
import { buildDirectorAssetCatalog, createMultimediaManifest } from './aiDirectorAssetOrchestration';
import { mediaSourceEnd, moveTimelineElement, trimTimelineElement } from './mediaTimeline';
import { parseProject } from './projectSchema';
import {
  applyMaterializationPlanToProjects,
  createMaterializationApproval,
  createMaterializationPlan,
  validateMaterializationPlan,
} from './aiDirectorTimelineAdapter';
import type { DirectorPlanProposal } from './aiDirectorContracts';

const script = `ESCENA 1: Apertura\nLugar: oficina\nPOLI: Presentamos una idea clara para la comunidad.\n\nESCENA 2: Contexto\nLugar: universidad\nPOLI: Ahora revisamos el contexto con calma.`;

const makeProject = (): Project => {
  const project = structuredClone(demoProject);
  const image: ImportedAsset = { id: 'timeline-image', name: 'Imagen local', category: 'image', mimeType: 'image/png', dataUrl: 'data:image/png;base64,fixture', sizeBytes: 20, width: 1080, height: 1920, createdAt: '2026-12-29T12:00:00.000Z' };
  const video: MediaAsset = { id: 'timeline-video', name: 'Video local', kind: 'video', mimeType: 'video/mp4', storageKey: 'media://timeline-video', originalFileName: 'video.mp4', sizeBytes: 100, duration: 9, width: 1920, height: 1080, importedAt: '2026-12-29T12:00:00.000Z', status: 'ready', orientation: 'landscape' };
  const audio = (id: string, text: string): AudioAsset => ({ id, name: id, kind: 'voice', mimeType: 'audio/wav', dataUrl: `data:audio/wav;base64,${id}`, sizeBytes: 40, duration: 3.2, createdAt: '2026-12-29T12:00:00.000Z', source: 'generated', silent: false, text, provider: 'local-kokoro' });
  project.name = 'Proyecto fuente protegido';
  project.assets = [image];
  project.mediaAssets = [video];
  project.audioAssets = [audio('timeline-voice-1', 'Presentamos una idea clara para la comunidad.'), audio('timeline-voice-2', 'Ahora revisamos el contexto con calma.')];
  project.updatedAt = '2026-12-29T12:00:00.000Z';
  return project;
};

const makeProposal = (): DirectorPlanProposal => {
  const base = adaptStructuredScriptToProposal(script, { title: 'Propuesta editable', topic: 'Participación', language: 'es-CO', fps: 24, createdAt: '2026-12-29T12:00:00.000Z' }).proposal;
  const sceneOne = base.scenes[0];
  const sceneTwo = base.scenes[1];
  const requirements = [
    { id: 'req-image', label: 'Imagen de apertura', role: 'visual' as const, kind: 'image' as const, required: true, requestedSource: 'existing-local' as const, status: 'available' as const, resolvedAssetId: 'timeline-image', sceneId: sceneOne.id },
    { id: 'req-voice-1', label: 'Narración apertura', role: 'voice' as const, kind: 'voice' as const, required: true, requestedSource: 'existing-local' as const, status: 'available' as const, resolvedAssetId: 'timeline-voice-1', sceneId: sceneOne.id },
    { id: 'req-video', label: 'Video de contexto', role: 'visual' as const, kind: 'video' as const, required: true, requestedSource: 'existing-local' as const, status: 'available' as const, resolvedAssetId: 'timeline-video', sceneId: sceneTwo.id },
    { id: 'req-voice-2', label: 'Narración contexto', role: 'voice' as const, kind: 'voice' as const, required: true, requestedSource: 'existing-local' as const, status: 'available' as const, resolvedAssetId: 'timeline-voice-2', sceneId: sceneTwo.id },
  ];
  return { ...base, assetRequirements: requirements, scenes: [{ ...sceneOne, assetRequirementIds: ['req-image', 'req-voice-1'] }, { ...sceneTwo, assetRequirementIds: ['req-video', 'req-voice-2'] }] };
};

const makeReadyPlan = () => {
  const sourceProject = makeProject();
  const proposal = makeProposal();
  const manifest = createMultimediaManifest(proposal, buildDirectorAssetCatalog(sourceProject), '2026-12-29T12:20:00.000Z').manifest!;
  return { sourceProject, proposal, manifest, plan: createMaterializationPlan(proposal, manifest, sourceProject, { createdAt: '2026-12-29T12:30:00.000Z' }) };
};

describe('AI Director proposal-to-timeline adapter', () => {
  it('maps multiple scenes to native editable media, audio and subtitle entities', () => {
    const { sourceProject, plan } = makeReadyPlan();
    expect(plan.status).toBe('ready');
    expect(plan.project).toBeDefined();
    expect(plan.project?.scenes).toHaveLength(2);
    expect(plan.project?.resolution).toEqual({ width: 1080, height: 1920 });
    expect(plan.project?.fps).toBe(24);
    expect(plan.project?.scenes[0].elements.some((element) => element.kind === 'object' && element.assetId === 'timeline-image')).toBe(true);
    expect(plan.project?.scenes[1].elements.some((element) => element.kind === 'media' && element.assetId === 'timeline-video')).toBe(true);
    expect(plan.project?.audioTracks).toHaveLength(2);
    expect(plan.project?.subtitles.length).toBeGreaterThanOrEqual(2);
    expect(plan.project?.mediaAssets?.find((asset) => asset.id === 'timeline-video')).toEqual(sourceProject.mediaAssets?.[0]);
    expect(plan.summary.tracksToCreateOrReuse).toEqual(expect.arrayContaining(['image', 'video', 'voice', 'subtitles']));
  });

  it('uses frame-safe bounds and preserves native asset references for timeline editing', () => {
    const { plan, sourceProject } = makeReadyPlan();
    const scene = plan.project!.scenes[1];
    const element = scene.elements.find((item) => item.assetId === 'timeline-video')!;
    const moved = moveTimelineElement(element, 1, scene.duration, plan.project!.fps);
    expect(moved.assetId).toBe(element.assetId);
    const trimmed = trimTimelineElement(moved, 'end', Math.max(moved.start + 1 / plan.project!.fps, moved.end - 1 / plan.project!.fps), scene.duration, sourceProject.mediaAssets![0], plan.project!.fps);
    expect(trimmed.end).toBeGreaterThan(trimmed.start);
    expect(mediaSourceEnd(trimmed, sourceProject.mediaAssets![0])).toBeLessThanOrEqual(sourceProject.mediaAssets![0].duration!);
  });

  it('marks estimated subtitle timing and never upgrades it to audio verified', () => {
    const { plan } = makeReadyPlan();
    expect(plan.warnings.some((item) => item.code === 'SUBTITLE_TIMING_ESTIMATED')).toBe(true);
    expect(plan.clips.filter((clip) => clip.kind === 'subtitle').every((clip) => clip.timingBasis === 'estimated')).toBe(true);
  });

  it('blocks complete materialization when a required resource is missing', () => {
    const sourceProject = makeProject();
    const proposal = makeProposal();
    proposal.assetRequirements[0] = { ...proposal.assetRequirements[0], resolvedAssetId: 'missing-image' };
    const manifest = createMultimediaManifest(proposal, buildDirectorAssetCatalog(sourceProject), '2026-12-29T12:20:00.000Z').manifest!;
    const plan = createMaterializationPlan(proposal, manifest, sourceProject, { createdAt: '2026-12-29T12:30:00.000Z' });
    expect(plan.status).toBe('blocked');
    expect(plan.errors.length).toBeGreaterThan(0);
    expect(plan.project).toBeDefined();
    expect(plan.summary.unresolvedRequired).toContain('Imagen de apertura');
  });

  it('reports optional unresolved resources without inventing files', () => {
    const sourceProject = makeProject();
    const proposal = makeProposal();
    const optional = { id: 'optional-graphic', label: 'Gráfico opcional', role: 'graphic' as const, kind: 'graphic' as const, required: false, requestedSource: 'user-import' as const, status: 'pending' as const, sceneId: proposal.scenes[0].id };
    proposal.assetRequirements = [...proposal.assetRequirements, optional];
    proposal.scenes[0] = { ...proposal.scenes[0], assetRequirementIds: [...proposal.scenes[0].assetRequirementIds, optional.id] };
    const manifest = createMultimediaManifest(proposal, buildDirectorAssetCatalog(sourceProject), '2026-12-29T12:20:00.000Z').manifest!;
    const plan = createMaterializationPlan(proposal, manifest, sourceProject, { createdAt: '2026-12-29T12:30:00.000Z' });
    expect(plan.status).toBe('ready');
    expect(plan.summary.unresolvedOptional).toContain('Gráfico opcional');
    expect(plan.project?.scenes[0].elements.some((element) => element.name === 'Gráfico opcional')).toBe(false);
  });

  it('rejects an invalid manifest before creating a project draft', () => {
    const { sourceProject, proposal, manifest } = makeReadyPlan();
    const broken = structuredClone(manifest);
    broken.resources = [];
    const plan = createMaterializationPlan(proposal, broken, sourceProject, { createdAt: '2026-12-29T12:30:00.000Z' });
    expect(plan.status).toBe('blocked');
    expect(plan.errors.some((item) => item.code === 'MANIFEST_REQUIREMENT_WITHOUT_RESOURCE')).toBe(true);
  });

  it('requires the current source fingerprint and explicit user approval', () => {
    const { sourceProject, plan } = makeReadyPlan();
    const projects = [sourceProject];
    const withoutApproval = applyMaterializationPlanToProjects(projects, sourceProject.id, plan);
    expect(withoutApproval.ok).toBe(false);
    expect(withoutApproval.projects).toBe(projects);
    const staleSource = structuredClone(sourceProject);
    staleSource.updatedAt = '2026-12-29T13:00:00.000Z';
    const staleApproval = createMaterializationApproval(plan.id, '2026-12-29T13:05:00.000Z');
    const stale = applyMaterializationPlanToProjects([staleSource], staleSource.id, plan, staleApproval);
    expect(stale.ok).toBe(false);
    expect(stale.errors.some((item) => item.code === 'MATERIALIZATION_PLAN_STALE')).toBe(true);
  });

  it('rejects application when the source project disappeared after preview', () => {
    const { sourceProject, plan } = makeReadyPlan();
    const replacement = structuredClone(sourceProject);
    replacement.id = 'replacement-project';
    const approval = createMaterializationApproval(plan.id, '2026-12-29T13:05:00.000Z');
    const result = applyMaterializationPlanToProjects([replacement], sourceProject.id, plan, approval);
    expect(result.ok).toBe(false);
    expect(result.projects).toEqual([replacement]);
    expect(result.errors.some((item) => item.code === 'MATERIALIZATION_SOURCE_NOT_FOUND')).toBe(true);
  });

  it('applies one approved plan atomically, preserves the source and prevents duplicates', () => {
    const { sourceProject, plan } = makeReadyPlan();
    const projects = [sourceProject];
    const approval = createMaterializationApproval(plan.id, '2026-12-29T13:05:00.000Z');
    const applied = applyMaterializationPlanToProjects(projects, sourceProject.id, plan, approval);
    expect(applied.ok).toBe(true);
    expect(applied.projects).toHaveLength(2);
    expect(applied.projects[0]).toEqual(sourceProject);
    expect(applied.currentProjectId).toBe(plan.project?.id);
    const duplicate = applyMaterializationPlanToProjects(applied.projects, plan.project!.id, plan, approval);
    expect(duplicate.ok).toBe(false);
    expect(duplicate.errors.some((item) => item.code === 'DUPLICATE_MATERIALIZATION')).toBe(true);
    expect(duplicate.projects).toHaveLength(2);
  });

  it('keeps generated projects compatible with the existing persistence schema', () => {
    const { plan } = makeReadyPlan();
    const parsed = parseProject(plan.project);
    expect(parsed.id).toBe(plan.project?.id);
    expect(validateMaterializationPlan(plan, makeProject())).toEqual([]);
  });
});
