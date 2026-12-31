import { describe, expect, it } from 'vitest';
import { directorPlanProposalSchema, type DirectorPlanProposal } from './aiDirectorContracts';
import { validateDirectorProposal } from './aiDirectorValidation';
import { useStudioStore } from '../store/useStudioStore';

const makeProposal = (): DirectorPlanProposal => ({
  contractVersion: '1.0.0',
  id: 'proposal-1',
  brief: { id: 'brief-1', title: 'Prueba', language: 'es-CO', topic: 'Educación', sourceText: 'POLI: Hola.', sourceKind: 'structured-script', targetDurationSeconds: 6 },
  output: { format: 'vertical', resolution: { width: 1080, height: 1920 }, fps: 30, targetDurationSeconds: 6 },
  scenes: [{ id: 'scene-1', sequence: 1, title: 'Inicio', setting: 'office', start: 0, end: 6, narrationSegmentIds: ['line-1'], assetRequirementIds: [] }],
  narration: [{ id: 'line-1', sceneId: 'scene-1', order: 0, speaker: 'POLI', text: 'Hola.' }],
  assetRequirements: [],
  subtitleRequirement: { id: 'subtitle-1', mode: 'phrase-duration', sourceNarrationIds: ['line-1'], maxLines: 2, style: 'dark-box', position: 'bottom' },
  transitions: [{ id: 'transition-1', sceneId: 'scene-1', type: 'cut', duration: 0 }],
  providers: [{ id: 'deterministic-parser', label: 'Parser local', mode: 'deterministic', locality: 'local', installed: true, supports: ['scene-planning'], requiresPermission: false, status: 'available' }],
  provenance: [{ id: 'provenance-1', origin: 'deterministic', source: 'test', inputHash: 'hash-1', providerId: 'deterministic-parser', parser: 'test' }],
});

describe('AI Director contracts', () => {
  it('accepts a valid versioned proposal through the runtime schema', () => {
    expect(directorPlanProposalSchema.safeParse(makeProposal()).success).toBe(true);
    expect(validateDirectorProposal(makeProposal()).ok).toBe(true);
  });

  it('rejects an unsupported contract version', () => {
    const result = validateDirectorProposal({ ...makeProposal(), contractVersion: '9.0.0' });
    expect(result.ok).toBe(false);
    expect(result.errors.some((issue) => issue.code === 'SCHEMA_INVALID')).toBe(true);
  });

  it('rejects duplicate identifiers across proposal collections', () => {
    const proposal = makeProposal();
    proposal.assetRequirements = [{ id: 'scene-1', label: 'Duplicado', role: 'visual', kind: 'image', required: false, requestedSource: 'existing-local', status: 'pending' }];
    const result = validateDirectorProposal(proposal);
    expect(result.errors.some((issue) => issue.code === 'DUPLICATE_IDENTIFIER')).toBe(true);
  });

  it('rejects invalid scene and subtitle cross-references', () => {
    const proposal = makeProposal();
    proposal.scenes[0].narrationSegmentIds = ['missing-line'];
    proposal.subtitleRequirement.sourceNarrationIds = ['missing-line'];
    const result = validateDirectorProposal(proposal);
    expect(result.ok).toBe(false);
    expect(result.errors.map((issue) => issue.code)).toEqual(expect.arrayContaining(['SCENE_NARRATION_REFERENCE_INVALID', 'SUBTITLE_NARRATION_REFERENCE_INVALID']));
  });

  it('rejects an incompatible provider capability', () => {
    const proposal = makeProposal();
    proposal.assetRequirements = [{ id: 'asset-1', label: 'Mapa', role: 'visual', kind: 'image', required: true, requestedSource: 'provider', status: 'ready', resolvedAssetId: 'media-1', providerId: 'deterministic-parser' }];
    proposal.scenes[0].assetRequirementIds = ['asset-1'];
    const result = validateDirectorProposal(proposal);
    expect(result.errors.some((issue) => issue.code === 'PROVIDER_CAPABILITY_INCOMPATIBLE')).toBe(true);
  });

  it('reports optional missing assets as warnings without blocking the proposal', () => {
    const proposal = makeProposal();
    proposal.assetRequirements = [{ id: 'asset-optional', label: 'Ilustración opcional', role: 'visual', kind: 'image', required: false, requestedSource: 'user-import', status: 'pending' }];
    const result = validateDirectorProposal(proposal);
    expect(result.ok).toBe(true);
    expect(result.warnings.some((issue) => issue.code === 'OPTIONAL_ASSET_UNAVAILABLE')).toBe(true);
  });

  it('blocks required resources that are still pending', () => {
    const proposal = makeProposal();
    proposal.assetRequirements = [{ id: 'asset-required', label: 'Narración', role: 'voice', kind: 'voice', required: true, requestedSource: 'generated-local', status: 'pending' }];
    const result = validateDirectorProposal(proposal);
    expect(result.ok).toBe(false);
    expect(result.errors.some((issue) => issue.code === 'REQUIRED_ASSET_UNAVAILABLE')).toBe(true);
  });

  it('is side-effect free and does not mutate the candidate proposal', () => {
    const proposal = makeProposal();
    const before = JSON.stringify(proposal);
    validateDirectorProposal(proposal);
    expect(JSON.stringify(proposal)).toBe(before);
  });

  it('does not mutate the shared Studio store while validating', () => {
    const proposal = makeProposal();
    const before = JSON.stringify(useStudioStore.getState().projects);
    validateDirectorProposal(proposal);
    expect(JSON.stringify(useStudioStore.getState().projects)).toBe(before);
  });

  it('rejects malformed values before semantic validation', () => {
    const result = validateDirectorProposal({ id: 'broken', scenes: [] });
    expect(result.ok).toBe(false);
    expect(result.errors.length).toBeGreaterThan(0);
  });
});
