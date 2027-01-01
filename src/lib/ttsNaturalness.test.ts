import { describe, expect, it } from 'vitest';
import { prepareSpanishNarration, recommendedSpanishVoiceSpeed } from './ttsNaturalness';

describe('Spanish TTS naturalness preparation', () => {
  it('keeps the meaning while adding conservative prosody punctuation', () => {
    const prepared = prepareSpanishNarration('Hoy quiero hablarte de algo sencillo pero importante');
    expect(prepared).toBe('Hoy, quiero hablarte de algo sencillo, pero importante.');
  });

  it('normalizes abbreviations without changing the user-facing source text', () => {
    expect(prepareSpanishNarration('Lee Art. 23 y pregunta')).toBe('Lee Artículo 23 y pregunta.');
  });

  it('can preserve a phrase boundary for duration probes', () => {
    expect(prepareSpanishNarration('Hoy es importante:', {}, { ensureTerminalSentence: false })).toBe('Hoy, es importante:');
    expect(prepareSpanishNarration('Hoy es importante:', {})).toBe('Hoy, es importante:');
  });

  it('uses a slightly slower conversational default for Spanish voices', () => {
    expect(recommendedSpanishVoiceSpeed('em_santa')).toBe(.96);
    expect(recommendedSpanishVoiceSpeed('em_alex')).toBe(.97);
  });
});
