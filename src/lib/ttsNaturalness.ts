import { normalizeNarrationText } from './scriptAudio';

export interface SpanishNarrationOptions {
  ensureTerminalSentence?: boolean;
}

/**
 * Prepares a copy of the user's Spanish script for TTS. The original text is
 * never replaced in the project; this only gives Kokoro clearer prosody cues.
 */
export const prepareSpanishNarration = (text: string, pronunciation: Record<string, string> = {}, options: SpanishNarrationOptions = {}): string => {
  let result = normalizeNarrationText(text, pronunciation)
    .replace(/\.\.\./g, '…')
    .replace(/\s*\n+\s*/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  result = result
    .replace(/\b(hoy|ahora|adem[aá]s|por eso|sin embargo)\s+(?=[A-Za-zÁÉÍÓÚÜÑáéíóúüñ])/gi, '$1, ')
    .replace(/\s+(pero|aunque)\s+/gi, ', $1 ')
    .replace(/\s*;\s*/g, '; ')
    .replace(/\s*:\s*/g, ': ')
    .replace(/\s+([,.;!?])/g, '$1')
    .replace(/([.!?])(?=[A-Za-zÁÉÍÓÚÜÑáéíóúüñ])/g, '$1 ')
    .trim();
  if (result && options.ensureTerminalSentence !== false && !/[.!?,;:…]$/.test(result)) result += '.';
  return result;
};

export const recommendedSpanishVoiceSpeed = (voiceId: string): number => {
  if (voiceId === 'em_santa') return .96;
  if (voiceId === 'ef_dora') return .98;
  return .97;
};
