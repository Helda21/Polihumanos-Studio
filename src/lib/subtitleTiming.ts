import type { SubtitleCue } from '../types/project';

const sentenceBoundary = /[.!?…]$/u;
const phraseBoundary = /[,;:!?…]$/u;

export interface SubtitleLayout {
  lines: string[];
  fontSize: number;
  lineHeight: number;
  height: number;
  width: number;
}

/** Split narration at sentence and phrase boundaries without dropping text. */
export function splitNarrationIntoChunks(text: string, maxWords = 9, mergeShortContinuations = false): string[] {
  const words = text.replace(/\s+/gu, ' ').trim().split(' ').filter(Boolean);
  if (!words.length) return [];
  const chunks: string[] = [];
  let current: string[] = [];
  const flush = () => {
    if (current.length) chunks.push(current.join(' '));
    current = [];
  };
  for (const word of words) {
    current.push(word);
    if (sentenceBoundary.test(word)) {
      flush();
      continue;
    }
    if (current.length >= maxWords) {
      const boundaryIndex = current.map((item) => phraseBoundary.test(item)).lastIndexOf(true);
      if (boundaryIndex >= 3 && boundaryIndex < current.length - 1) {
        chunks.push(current.slice(0, boundaryIndex + 1).join(' '));
        current = current.slice(boundaryIndex + 1);
      } else {
        flush();
      }
    }
  }
  flush();
  if (!mergeShortContinuations) return chunks;
  const mergeLimit = Math.max(maxWords + 7, maxWords * 2);
  const readableChunks: string[] = [];
  for (const chunk of chunks) {
    const previous = readableChunks.at(-1);
    if (!previous) {
      readableChunks.push(chunk);
      continue;
    }
    const previousEndsSentence = sentenceBoundary.test(previous);
    const previousEndsPhrase = phraseBoundary.test(previous);
    const chunkWordCount = chunk.split(/\s+/u).filter(Boolean).length;
    const combinedWordCount = previous.split(/\s+/u).filter(Boolean).length + chunkWordCount;
    const shortContinuation = chunkWordCount <= 3;
    const canMerge = !previousEndsSentence
      && combinedWordCount <= mergeLimit
      && (!previousEndsPhrase || shortContinuation);
    if (canMerge) readableChunks[readableChunks.length - 1] = `${previous} ${chunk}`;
    else readableChunks.push(chunk);
  }
  return readableChunks;
}

function fallbackPhraseWeight(chunk: string): number {
  const wordWeight = Math.max(1, chunk.split(/\s+/u).length);
  const punctuationWeight = sentenceBoundary.test(chunk) ? 1.2 : phraseBoundary.test(chunk) ? 1.08 : 1;
  return wordWeight * punctuationWeight;
}

/** Create contiguous cues from measured phrase durations or deterministic punctuation weights. */
export function buildAlignedSubtitleCues(text: string, duration: number, phraseDurations?: number[], maxWords = 9, mergeShortContinuations = false): SubtitleCue[] {
  const chunks = splitNarrationIntoChunks(text, maxWords, mergeShortContinuations);
  const safeDuration = Math.max(.2, duration);
  if (!chunks.length) return [];
  const weights = chunks.map((chunk, index) => {
    const measured = Number(phraseDurations?.[index]);
    return Number.isFinite(measured) && measured > 0 ? measured : fallbackPhraseWeight(chunk);
  });
  const totalWeight = weights.reduce((sum, weight) => sum + weight, 0);
  const minimumCueDuration = Math.min(.18, safeDuration / chunks.length);
  let cursor = 0;
  return chunks.map((chunk, index) => {
    const start = cursor;
    const end = index === chunks.length - 1
      ? safeDuration
      : Math.min(safeDuration, Math.max(start + minimumCueDuration, start + safeDuration * (weights[index] / totalWeight)));
    cursor = end;
    return { id: `subtitle-${index + 1}`, start, end, text: chunk };
  });
}

/** Align internal cue boundaries to the same frame clock used by Remotion. */
export function snapSubtitleCuesToFrames(cues: SubtitleCue[], duration: number, fps = 30): SubtitleCue[] {
  if (!cues.length || !Number.isFinite(fps) || fps <= 0) return cues;
  const safeDuration = Math.max(.2, Number.isFinite(duration) ? duration : .2);
  let cursor = 0;
  return cues.map((cue, index) => {
    const start = index === 0 ? 0 : cursor;
    const roundedEnd = Math.round(Math.max(start + 1 / fps, cue.end) * fps) / fps;
    const end = index === cues.length - 1
      ? safeDuration
      : Math.min(safeDuration, Math.max(start + 1 / fps, roundedEnd));
    cursor = end;
    return { ...cue, start, end };
  });
}

/** Backwards-compatible weighted timing when no phrase probes are available. */
export function buildTimedSubtitleCues(text: string, duration: number, maxWords = 9): SubtitleCue[] {
  return buildAlignedSubtitleCues(text, duration, undefined, maxWords);
}

function measuredWidth(text: string, fontSize: number, fontFamily: string): number {
  if (typeof document !== 'undefined') {
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d');
    if (context) {
      context.font = `600 ${fontSize * 10}px ${fontFamily}`;
      return context.measureText(text).width / 10;
    }
  }
  return text.length * fontSize * .52;
}

function wrapByMeasuredWidth(text: string, maxWidth: number, fontSize: number, fontFamily: string): string[] {
  const words = text.replace(/\s+/gu, ' ').trim().split(' ').filter(Boolean);
  const lines: string[] = [];
  let line = '';
  for (const word of words) {
    const candidate = line ? `${line} ${word}` : word;
    if (!line || measuredWidth(candidate, fontSize, fontFamily) <= maxWidth) line = candidate;
    else { lines.push(line); line = word; }
  }
  if (line) lines.push(line);
  return lines;
}

/** Measure with the browser's actual font when available and fit to two lines without ellipsizing. */
export function fitSubtitleLayout(text: string, baseFontSize: number, maxWidth = 84, maxLines = 2, fontFamily = 'DM Sans, sans-serif'): SubtitleLayout {
  const safeLines = Math.max(1, Math.min(2, maxLines));
  let fontSize = Math.max(2.2, baseFontSize);
  let lines = wrapByMeasuredWidth(text, maxWidth, fontSize, fontFamily);
  while (lines.length > safeLines && fontSize > 2.2) {
    fontSize = Math.max(2.2, fontSize - .2);
    lines = wrapByMeasuredWidth(text, maxWidth, fontSize, fontFamily);
  }
  if (lines.length > safeLines) {
    const words = text.replace(/\s+/gu, ' ').trim().split(' ').filter(Boolean);
    const splitAt = Math.ceil(words.length / safeLines);
    lines = [words.slice(0, splitAt).join(' '), words.slice(splitAt).join(' ')].filter(Boolean).slice(0, safeLines);
  }
  const lineHeight = fontSize * 1.22;
  return { lines, fontSize, lineHeight, height: lines.length * lineHeight + 8, width: maxWidth };
}

export function subtitleWords(cue: SubtitleCue): string[] {
  return cue.text.replace(/\s+/gu, ' ').trim().split(' ').filter(Boolean);
}
