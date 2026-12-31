import { describe, expect, it } from 'vitest';
import { normalizeNarrationText, parseStructuredScript, parseVoiceScript } from './scriptAudio';

describe('script-to-audio helpers', () => {
  it('detects speakers and joins continuation lines', () => {
    expect(parseVoiceScript('POLI:\nHola.\nCIUDADANO: Todavía espero.')).toEqual([
      { id: 'script-1', speaker: 'POLI', text: 'Hola.', line: 1 },
      { id: 'script-2', speaker: 'CIUDADANO', text: 'Todavía espero.', line: 3 },
    ]);
  });

  it('normalizes pronunciation without mutating the source text', () => {
    expect(normalizeNarrationText('Art. 23, Polihumanos.', { Polihumanos: 'Poli-humanos' })).toBe('Artículo 23, Poli-humanos.');
  });

  it('parses structured scenes deterministically without pretending to be an LLM', () => {
    const result = parseStructuredScript('ESCENA 1: La espera\nLugar: oficina pública\nPOLI: Buenos días.\nCIUDADANO: Necesito información.\n\nESCENA 2: La respuesta\nLUGAR: calle\nNARRADOR: La conversación continúa.');
    expect(result.parser).toBe('deterministic');
    expect(result.scenes).toHaveLength(2);
    expect(result.scenes[0]).toMatchObject({ title: 'La espera', setting: 'office', participants: ['POLI', 'CIUDADANO'] });
    expect(result.scenes[1]).toMatchObject({ title: 'La respuesta', setting: 'street', participants: ['NARRADOR'] });
    expect(result.scenes[0].lines[1].text).toBe('Necesito información.');
  });
});
