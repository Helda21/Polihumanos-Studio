import { describe, expect, it } from 'vitest';
import { useStudioStore } from '../store/useStudioStore';
import { createDirectorPlanningController, planDirectorInput } from './aiDirectorPlanner';
import type { DirectorPlanProposal } from './aiDirectorContracts';

const structuredScript = `ESCENA 1: Inicio
Lugar: oficina
POLI: We can learn together.

ESCENA 2: Cierre
Lugar: universidad
NARRADOR: La participación empieza con información.`;

const validExternalProposal = (): DirectorPlanProposal => ({
  contractVersion: '1.0.0',
  id: 'external-proposal-1',
  brief: {
    id: 'external-brief-1',
    title: 'Brief importado',
    language: 'es-CO',
    topic: 'Participación',
    sourceText: 'Texto externo original.',
    sourceKind: 'external-proposal',
    targetDurationSeconds: 6,
    narrativeFormat: 'explainer',
    visualDirection: 'Poli permanece visible con movimientos suaves.',
  },
  output: { format: 'vertical', resolution: { width: 1080, height: 1920 }, fps: 30, targetDurationSeconds: 6 },
  scenes: [{
    id: 'external-scene-1', sequence: 1, title: 'Inicio', setting: 'office', start: 0, end: 6,
    narrationSegmentIds: ['external-line-1'], assetRequirementIds: [],
    visualDirection: 'Plano medio con título legible.', camera: { shot: 'medium', movement: 'static' },
  }],
  narration: [{ id: 'external-line-1', sceneId: 'external-scene-1', order: 0, speaker: 'POLI', text: 'Texto externo.' }],
  assetRequirements: [],
  subtitleRequirement: { id: 'external-subtitles-1', mode: 'phrase-duration', sourceNarrationIds: ['external-line-1'], maxLines: 2, style: 'dark-box', position: 'bottom' },
  transitions: [{ id: 'external-transition-1', sceneId: 'external-scene-1', type: 'cut', duration: 0 }],
  providers: [{ id: 'external-parser', label: 'Importación validada', mode: 'deterministic', locality: 'local', installed: true, supports: ['scene-planning'], requiresPermission: false, status: 'available' }],
  provenance: [{ id: 'external-provenance-1', origin: 'imported', source: 'external.fixture.json', inputHash: 'external-hash-1' }],
});

describe('AI Director planning engine', () => {
  it('plans a structured screenplay without losing the exact source', () => {
    const result = planDirectorInput({
      mode: 'structured-script',
      sourceText: structuredScript,
      adapterOptions: { language: 'en-US', format: 'square', targetDurationSeconds: 10, narrativeFormat: 'documentary', visualDirection: 'Cámara estable y clara.' },
    });
    expect(result.state).toBe('awaiting-human-review');
    expect(result.validation.ok).toBe(true);
    expect(result.sourceText).toBe(structuredScript);
    expect(result.proposal?.brief.sourceText).toBe(structuredScript);
    expect(result.proposal?.brief.language).toBe('en-US');
    expect(result.proposal?.brief.narrativeFormat).toBe('documentary');
    expect(result.proposal?.output.resolution).toEqual({ width: 1080, height: 1080 });
    expect(result.proposal?.scenes[0].camera).toBeDefined();
  });

  it('plans the existing AI Video prompt format through the deterministic adapter', () => {
    const prompt = 'Genera un video horizontal de 12 segundos sobre participación ciudadana con Poli en una oficina.';
    const result = planDirectorInput({
      mode: 'ai-video-prompt',
      sourceText: prompt,
      promptDefaults: { characterId: 'poli', setting: 'office', format: 'horizontal', duration: 12 },
    });
    expect(result.state).toBe('awaiting-human-review');
    expect(result.proposal?.brief.sourceText).toBe(prompt);
    expect(result.proposal?.output.format).toBe('horizontal');
    expect(result.proposal?.output.resolution).toEqual({ width: 1920, height: 1080 });
    expect(result.proposal?.provenance[0].origin).toBe('deterministic');
  });

  it('validates an external proposal without importing or mutating it', () => {
    const proposal = validExternalProposal();
    const before = JSON.stringify(proposal);
    const storeBefore = JSON.stringify(useStudioStore.getState().projects);
    const result = planDirectorInput({ mode: 'external-proposal', sourceText: JSON.stringify(proposal), externalProposal: proposal });
    expect(result.state).toBe('awaiting-human-review');
    expect(result.proposal?.id).toBe(proposal.id);
    expect(JSON.stringify(proposal)).toBe(before);
    expect(JSON.stringify(useStudioStore.getState().projects)).toBe(storeBefore);
  });

  it('rejects malformed external JSON before inventing a proposal', () => {
    const result = planDirectorInput({ mode: 'external-proposal', sourceText: '{broken' });
    expect(result.state).toBe('validation-failed');
    expect(result.proposal).toBeUndefined();
    expect(result.validation.errors[0].code).toBe('EXTERNAL_PROPOSAL_JSON_INVALID');
  });

  it('keeps a natural-language brief pending when no generative provider is available', () => {
    const brief = 'Un video educativo sobre cómo participar en una comunidad.';
    const result = planDirectorInput({ mode: 'creative-brief', sourceText: brief });
    expect(result.state).toBe('awaiting-provider');
    expect(result.proposal).toBeUndefined();
    expect(result.sourceText).toBe(brief);
    expect(result.validation.warnings[0].code).toBe('GENERATION_PROVIDER_REQUIRED');
    expect(result.message).toContain('No se inventarán');
  });

  it('does not pretend that a declared provider has already generated a brief', () => {
    const result = planDirectorInput({
      mode: 'creative-brief',
      sourceText: 'Create an explainer about civic participation.',
      providers: [{ id: 'future-local-planner', label: 'Future planner', mode: 'local', locality: 'local', installed: true, supports: ['script-generation'], requiresPermission: false, status: 'available' }],
    });
    expect(result.state).toBe('awaiting-provider');
    expect(result.proposal).toBeUndefined();
    expect(result.validation.warnings[0].message).toContain('declarado');
  });

  it('surfaces pending optional assets and blocks pending required assets', () => {
    const optional = validExternalProposal();
    optional.assetRequirements = [{ id: 'optional-asset-1', label: 'Mapa opcional', description: 'Mapa estilizado', role: 'visual', kind: 'image', required: false, requestedSource: 'user-import', status: 'pending' }];
    const optionalResult = planDirectorInput({ mode: 'external-proposal', sourceText: JSON.stringify(optional), externalProposal: optional });
    expect(optionalResult.state).toBe('awaiting-human-review');
    expect(optionalResult.validation.warnings.some((item) => item.code === 'OPTIONAL_ASSET_UNAVAILABLE')).toBe(true);

    const required = validExternalProposal();
    required.assetRequirements = [{ id: 'required-asset-1', label: 'Narración requerida', role: 'voice', kind: 'voice', required: true, requestedSource: 'generated-local', status: 'pending' }];
    const requiredResult = planDirectorInput({ mode: 'external-proposal', sourceText: JSON.stringify(required), externalProposal: required });
    expect(requiredResult.state).toBe('validation-failed');
    expect(requiredResult.validation.errors.some((item) => item.code === 'REQUIRED_ASSET_UNAVAILABLE')).toBe(true);
  });

  it('is reproducible for identical prompt input and options', () => {
    const request = { mode: 'ai-video-prompt' as const, sourceText: 'Genera un video cuadrado de 8 segundos sobre ciudadanía.', promptDefaults: { characterId: 'poli' as const, setting: 'office' as const, format: 'square' as const, duration: 8 } };
    const first = planDirectorInput(request);
    const second = planDirectorInput(request);
    expect(first.proposal).toEqual(second.proposal);
  });

  it('cancels outdated asynchronous results so newer input wins', async () => {
    const controller = createDirectorPlanningController();
    const first = controller.plan({ mode: 'structured-script', sourceText: structuredScript });
    const second = controller.plan({ mode: 'structured-script', sourceText: `${structuredScript}\nPOLI: Nueva entrada.` });
    const firstResult = await first;
    const secondResult = await second;
    expect(firstResult.state).toBe('cancelled');
    expect(secondResult.state).toBe('awaiting-human-review');
    expect(secondResult.sourceText).toContain('Nueva entrada');
  });

  it('cancels the current request explicitly', async () => {
    const controller = createDirectorPlanningController();
    const pending = controller.plan({ mode: 'structured-script', sourceText: structuredScript });
    controller.cancel();
    expect((await pending).state).toBe('cancelled');
  });
});
