import type { SubtitleCue } from '../types/project';

const toSeconds = (stamp: string): number => {
  const [hours, minutes, secondsAndMillis] = stamp.trim().split(':');
  const [seconds, millis] = secondsAndMillis.split(',');
  return Number(hours) * 3600 + Number(minutes) * 60 + Number(seconds) + Number(millis) / 1000;
};

const toStamp = (value: number): string => {
  const milliseconds = Math.max(0, Math.round(value * 1000));
  const hours = Math.floor(milliseconds / 3_600_000);
  const minutes = Math.floor((milliseconds % 3_600_000) / 60_000);
  const seconds = Math.floor((milliseconds % 60_000) / 1000);
  const millis = milliseconds % 1000;
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')},${String(millis).padStart(3, '0')}`;
};

export const parseSrt = (content: string): SubtitleCue[] => {
  const blocks = content.replaceAll('\r', '').trim().split(/\n\s*\n/).filter(Boolean);
  return blocks.flatMap((block, index) => {
    const lines = block.split('\n');
    const timingIndex = lines.findIndex((line) => line.includes('-->'));
    if (timingIndex === -1) return [];
    const [start, end] = lines[timingIndex].split('-->');
    return [{ id: `srt-${index + 1}`, start: toSeconds(start), end: toSeconds(end), text: lines.slice(timingIndex + 1).join('\n').trim() }];
  });
};

export const serializeSrt = (cues: SubtitleCue[]): string => cues
  .slice().sort((a, b) => a.start - b.start)
  .map((cue, index) => `${index + 1}\n${toStamp(cue.start)} --> ${toStamp(cue.end)}\n${cue.text.trim()}\n`)
  .join('\n');

const toVttStamp = (value: number): string => toStamp(value).replace(',', '.');

export const serializeVtt = (cues: SubtitleCue[]): string => `WEBVTT\n\n${cues
  .slice().sort((a, b) => a.start - b.start)
  .map((cue, index) => `${index + 1}\n${toVttStamp(cue.start)} --> ${toVttStamp(cue.end)}\n${cue.text.trim()}\n`)
  .join('\n')}`;

export const serializeTxt = (cues: SubtitleCue[]): string => cues
  .slice().sort((a, b) => a.start - b.start)
  .map((cue) => cue.text.trim())
  .join('\n\n');
