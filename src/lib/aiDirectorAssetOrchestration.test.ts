import { describe, expect, it } from 'vitest';
import { demoProject } from '../data/demoProject';
import type { AudioAsset, ImportedAsset, MediaAsset } from '../types/project';
import { adaptStructuredScriptToProposal } from './aiDirectorAdapter';
import { planDirectorInput } from './aiDirectorPlanner';
import {
  assignExistingAsset,
  assignNarrationVoiceProfile,
  buildDirectorAssetCatalog,
  cancelAssetAssignment,
  createMultimediaManifest,
  isCatalogEntryCompatible,
  removeAssetAssignment,
  requestProviderAssignment,
  retryAssetAssignment,
  transitionAssetLifecycle,
  validateMultimediaManifest,
} from './aiDirectorAssetOrchestration';
import type { DirectorPlanProposal } from './aiDirectorContracts';

const source = 'ESCENA 1: Introducción\nLugar: oficina\nPOLI: Hola, esta es una prueba de recursos locales.';

const makeProposal = (): DirectorPlanProposal => {
  const base = adaptStructuredScriptToProposal(source, { title: 'Orquestación', topic: 'Prueba', language: 'es-CO', createdAt: '2026-12-29T12:00:00.000Z' }).proposal;
  const sceneId = base.scenes[0].id;
  const requirements = [
    { id: 'asset-image', label: 'Ilustración de apoyo', role: 'visual' as const, kind: 'image' as const, required: true, requestedSource: 'existing-local' as const, status: 'available' as const, resolvedAssetId: 'image-local', sceneId },
    { id: 'asset-video', label: 'Video de contexto', role: 'visual' as const, kind: 'video' as const, required: false, requestedSource: 'existing-local' as const, status: 'available' as const, resolvedAssetId: 'video-local', sceneId },
    { id: 'asset-voice', label: 'Voz de Poli', role: 'voice' as const, kind: 'voice' as const, required: true, requestedSource: 'existing-local' as const, status: 'available' as const, resolvedAssetId: 'voice-local', sceneId },
  ];
  return { ...base, assetRequirements: requirements, scenes: base.scenes.map((scene) => ({ ...scene, assetRequirementIds: requirements.map((item) => item.id) })) };
};

const makeProject = () => {
  const project = structuredClone(demoProject);
  const imported: ImportedAsset = { id: 'image-local', name: 'Mapa local', category: 'image', mimeType: 'image/png', dataUrl: 'data:image/png;base64,fixture', sizeBytes: 10, width: 1080, height: 1920, createdAt: '2026-12-29T12:00:00.000Z' };
  const media: MediaAsset = { id: 'video-local', name: 'Contexto local', kind: 'video', mimeType: 'video/mp4', storageKey: 'media://video-local', originalFileName: 'contexto.mp4', sizeBytes: 20, duration: 8, width: 1080, height: 1920, importedAt: '2026-12-29T12:00:00.000Z', status: 'ready' };
  const voice: AudioAsset = { id: 'voice-local', name: 'Poli WAV', kind: 'voice', mimeType: 'audio/wav', dataUrl: 'data:audio/wav;base64,fixture', sizeBytes: 30, duration: 4, createdAt: '2026-12-29T12:00:00.000Z', source: 'generated', silent: false, provider: 'local-kokoro' };
  project.assets = [imported];
  project.mediaAssets = [media];
  project.audioAssets = [voice];
  return project;
};

describe('AI Director multimedia orchestration', () => {
  it('builds a catalog without copying media bytes into orchestration metadata', () => {
    const catalog = buildDirectorAssetCatalog(makeProject());
    expect(catalog.map((entry) => entry.id)).toEqual(expect.arrayContaining(['image-local', 'video-local', 'voice-local', 'voice-poli-local']));
    expect(catalog.find((entry) => entry.id === 'video-local')).toMatchObject({ source: 'media-vault', kind: 'video', status: 'available', durationSeconds: 8 });
    expect(catalog.find((entry) => entry.id === 'image-local')).not.toHaveProperty('dataUrl');
  });

  it('creates deterministic, traceable assignments for compatible existing assets', () => {
    const first = createMultimediaManifest(makeProposal(), buildDirectorAssetCatalog(makeProject()), '2026-12-29T12:10:00.000Z');
    const second = createMultimediaManifest(makeProposal(), buildDirectorAssetCatalog(makeProject()), '2026-12-29T12:10:00.000Z');
    expect(first.manifest).toBeDefined();
    expect(first.ok).toBe(true);
    expect(first.manifest).toEqual(second.manifest);
    expect(first.manifest?.resources).toEqual(expect.arrayContaining([
      expect.objectContaining({ requirementId: 'asset-image', lifecycle: 'ready', resolutionStrategy: 'reuse-existing', assignedAssetId: 'image-local' }),
      expect.objectContaining({ requirementId: 'asset-voice', lifecycle: 'ready', assignedAssetId: 'voice-local' }),
    ]));
  });

  it('keeps required missing resources explicit instead of inventing a provider result', () => {
    const proposal = makeProposal();
    proposal.assetRequirements[0] = { ...proposal.assetRequirements[0], resolvedAssetId: 'not-in-library' };
    const result = createMultimediaManifest(proposal, buildDirectorAssetCatalog(makeProject()), '2026-12-29T12:10:00.000Z');
    expect(result.manifest?.resources[0]).toMatchObject({ lifecycle: 'failed', resolutionStrategy: 'unresolved' });
    expect(result.errors.some((item) => item.code === 'DIRECTOR_ASSET_REFERENCE_NOT_FOUND')).toBe(true);
    expect(result.manifest?.unresolvedDependencies).toContain('asset-image');
  });

  it('represents user import and provider work as separate pending strategies', () => {
    const proposal = makeProposal();
    const sceneId = proposal.scenes[0].id;
    proposal.assetRequirements = [
      { id: 'manual', label: 'Foto pendiente', role: 'visual', kind: 'image', required: false, requestedSource: 'user-import', status: 'pending', sceneId },
      { id: 'provider', label: 'Gráfico futuro', role: 'graphic', kind: 'graphic', required: false, requestedSource: 'provider', status: 'pending', providerId: 'offline-image', sceneId },
    ];
    proposal.scenes[0].assetRequirementIds = ['manual', 'provider'];
    proposal.providers = [{ id: 'offline-image', label: 'Proveedor no conectado', mode: 'local', locality: 'local', installed: false, supports: ['image-generation'], requiresPermission: false, status: 'offline' }];
    const result = createMultimediaManifest(proposal, [], '2026-12-29T12:10:00.000Z');
    expect(result.manifest?.resources).toEqual(expect.arrayContaining([
      expect.objectContaining({ requirementId: 'manual', lifecycle: 'awaiting-assignment', resolutionStrategy: 'manual-import' }),
      expect.objectContaining({ requirementId: 'provider', lifecycle: 'awaiting-provider', resolutionStrategy: 'request-provider' }),
    ]));
  });

  it('keeps a structurally valid external proposal visible when a required asset is pending', () => {
    const proposal = makeProposal();
    proposal.assetRequirements = [{ ...proposal.assetRequirements[0], status: 'pending', requestedSource: 'user-import', resolvedAssetId: undefined, requestedAssetId: undefined }];
    proposal.scenes[0].assetRequirementIds = ['asset-image'];
    const result = planDirectorInput({ mode: 'external-proposal', sourceText: JSON.stringify(proposal) });
    expect(result.state).toBe('validation-failed');
    expect(result.proposal?.id).toBe(proposal.id);
    const manifest = createMultimediaManifest(result.proposal!, []).manifest;
    expect(manifest?.resources[0]).toMatchObject({ lifecycle: 'awaiting-assignment', resolutionStrategy: 'manual-import' });
  });

  it('rejects incompatible kinds, silent voices and insufficient resources', () => {
    const imageRequirement = makeProposal().assetRequirements[0];
    const catalog = buildDirectorAssetCatalog(makeProject());
    expect(isCatalogEntryCompatible(imageRequirement, catalog.find((entry) => entry.id === 'video-local')!).compatible).toBe(false);
    const silent = { ...catalog.find((entry) => entry.id === 'voice-local')!, audioSilent: true };
    expect(isCatalogEntryCompatible(makeProposal().assetRequirements[2], silent).compatible).toBe(false);
    expect(isCatalogEntryCompatible({ ...imageRequirement, expectedResolution: { width: 4000, height: 4000 } }, catalog.find((entry) => entry.id === 'image-local')!).compatible).toBe(false);
  });

  it('keeps narration text and subtitle timing honest until real audio is verified', () => {
    const proposal = makeProposal();
    proposal.assetRequirements = [];
    proposal.scenes = proposal.scenes.map((scene) => ({ ...scene, assetRequirementIds: [] }));
    const result = createMultimediaManifest(proposal, [], '2026-12-29T12:10:00.000Z');
    expect(result.manifest?.narration[0]).toMatchObject({ text: proposal.narration[0].text, speaker: proposal.narration[0].speaker, timingBasis: 'estimated', alignmentVerified: false, lifecycle: 'awaiting-assignment' });
    expect(result.manifest?.subtitles).toMatchObject({ timingBasis: 'estimated', verifiedAgainstAudio: false, maxLines: 2 });
  });

  it('associates a voice profile without falsely marking an audio file ready', () => {
    const manifest = createMultimediaManifest(makeProposal(), buildDirectorAssetCatalog(makeProject()), '2026-12-29T12:10:00.000Z').manifest!;
    const narration = manifest.narration[0];
    const profile = buildDirectorAssetCatalog(makeProject()).find((entry) => entry.id === 'voice-poli-local')!;
    const assigned = assignNarrationVoiceProfile(manifest, narration.narrationId, profile);
    expect(assigned.manifest.narration[0]).toMatchObject({ lifecycle: 'awaiting-provider', voiceProfileId: 'voice-poli-local', alignmentVerified: false });
    expect(assigned.manifest.narration[0].audioAssetId).toBeUndefined();
    expect(assigned.manifest.unresolvedDependencies).toContain(`narration:${narration.narrationId}`);
  });

  it('assigns and removes resources immutably', () => {
    const result = createMultimediaManifest(makeProposal(), [], '2026-12-29T12:10:00.000Z');
    const manifest = result.manifest!;
    const before = JSON.stringify(manifest);
    const assigned = assignExistingAsset(manifest, 'asset-image', buildDirectorAssetCatalog(makeProject()).find((entry) => entry.id === 'image-local')!);
    expect(assigned.changed).toBe(true);
    expect(assigned.manifest.resources.find((item) => item.requirementId === 'asset-image')).toMatchObject({ lifecycle: 'ready', assignedAssetId: 'image-local' });
    expect(JSON.stringify(manifest)).toBe(before);
    const removed = removeAssetAssignment(assigned.manifest, 'asset-image');
    expect(removed.manifest.resources.find((item) => item.requirementId === 'asset-image')).toMatchObject({ lifecycle: 'awaiting-assignment', resolutionStrategy: 'unresolved' });
  });

  it('prevents duplicate provider jobs and never calls a provider', () => {
    const proposal = makeProposal();
    const sceneId = proposal.scenes[0].id;
    proposal.assetRequirements = [{ id: 'provider', label: 'Video remoto', role: 'visual', kind: 'video', required: false, requestedSource: 'provider', status: 'pending', providerId: 'video-provider', sceneId }];
    proposal.scenes[0].assetRequirementIds = ['provider'];
    proposal.providers = [{ id: 'video-provider', label: 'Video remoto', mode: 'cloud', locality: 'remote', installed: true, supports: ['video-generation'], requiresPermission: true, status: 'available' }];
    const manifest = createMultimediaManifest(proposal, [], '2026-12-29T12:10:00.000Z').manifest!;
    const first = requestProviderAssignment(manifest, 'provider');
    expect(first.changed).toBe(false);
    expect(first.warnings[0]).toContain('Ya existe');
    expect(first.manifest.resources[0].lifecycle).toBe('awaiting-provider');
  });

  it('enforces lifecycle transitions and cancellation/retry semantics', () => {
    const manifest = createMultimediaManifest(makeProposal(), [], '2026-12-29T12:10:00.000Z').manifest!;
    const pending = manifest.resources[0];
    expect(transitionAssetLifecycle(pending, 'processing').ok).toBe(false);
    const cancelled = cancelAssetAssignment(manifest, pending.requirementId);
    expect(cancelled.manifest.resources[0].lifecycle).toBe('cancelled');
    const retried = retryAssetAssignment(cancelled.manifest, pending.requirementId);
    expect(retried.manifest.resources[0].lifecycle).toBe('awaiting-assignment');
  });

  it('validates manifest references and refuses ready assignments without a stable reference', () => {
    const manifest = createMultimediaManifest(makeProposal(), buildDirectorAssetCatalog(makeProject()), '2026-12-29T12:10:00.000Z').manifest!;
    const valid = validateMultimediaManifest(manifest);
    expect(valid.ok).toBe(true);
    const broken = structuredClone(manifest);
    broken.resources[0].lifecycle = 'ready';
    delete broken.resources[0].assignedAssetId;
    delete broken.resources[0].assignedVoiceProfileId;
    expect(validateMultimediaManifest(broken).errors.some((item) => item.code === 'MANIFEST_READY_WITHOUT_ASSIGNMENT')).toBe(true);
  });

  it('does not mutate the Studio project while cataloging or creating a manifest', () => {
    const project = makeProject();
    const before = JSON.stringify(project);
    createMultimediaManifest(makeProposal(), buildDirectorAssetCatalog(project), '2026-12-29T12:10:00.000Z');
    expect(JSON.stringify(project)).toBe(before);
  });
});
