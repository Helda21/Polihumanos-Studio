import { describe, expect, it } from 'vitest';
import { adaptAIVideoPromptToProposal, adaptStructuredScriptToProposal } from './aiDirectorAdapter';

const structuredScript = [
  'ESCENA 1: La pregunta',
  'Lugar: universidad',
  'POLI: Preguntar también es participar.',
  '',
  'ESCENA 2: La acción',
  'Lugar: congreso',
  'NARRADOR: Informarse ayuda a cuidar las decisiones compartidas.',
].join('\n');

describe('AI Director deterministic adapter', () => {
  it('wraps the existing structured-script parser without changing dialogue text', () => {
    const result = adaptStructuredScriptToProposal(structuredScript, { format: 'horizontal', createdAt: '2026-12-29T00:00:00.000Z' });
    expect(result.validation.ok).toBe(true);
    expect(result.proposal.brief.sourceText).toBe(structuredScript);
    expect(result.proposal.brief.sourceKind).toBe('structured-script');
    expect(result.proposal.scenes).toHaveLength(2);
    expect(result.proposal.narration.map((line) => line.text)).toEqual(['Preguntar también es participar.', 'Informarse ayuda a cuidar las decisiones compartidas.']);
    expect(result.proposal.output).toMatchObject({ format: 'horizontal', resolution: { width: 1920, height: 1080 }, fps: 30 });
    expect(result.proposal.provenance[0]).toMatchObject({ origin: 'deterministic', parser: 'parseStructuredScript', providerId: 'deterministic-parser' });
  });

  it('is deterministic for identical input and options', () => {
    const options = { format: 'square' as const, createdAt: '2026-12-29T00:00:00.000Z' };
    const first = adaptStructuredScriptToProposal(structuredScript, options);
    const second = adaptStructuredScriptToProposal(structuredScript, options);
    expect(second.proposal).toEqual(first.proposal);
    expect(second.validation).toEqual(first.validation);
  });

  it('adapts the existing prompt parser without presenting it as an external LLM', () => {
    const result = adaptAIVideoPromptToProposal('Crea un video horizontal de 12 segundos sobre participación ciudadana.', { characterId: 'poli', setting: 'office', format: 'vertical', duration: 15 });
    expect(result.validation.ok).toBe(true);
    expect(result.proposal.brief.sourceKind).toBe('prompt');
    expect(result.proposal.brief.sourceText).toContain('Crea un video horizontal');
    expect(result.proposal.output.format).toBe('horizontal');
    expect(result.proposal.provenance[0].origin).toBe('deterministic');
  });

  it('fails explicitly instead of inventing content for an empty input', () => {
    expect(() => adaptStructuredScriptToProposal('   ')).toThrow(/no puede estar vacío/);
    expect(() => adaptAIVideoPromptToProposal('   ', { characterId: 'poli', setting: 'office', format: 'vertical', duration: 15 })).toThrow(/no puede estar vacío/);
  });
});
