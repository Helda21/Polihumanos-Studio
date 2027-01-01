import { describe, expect, it } from 'vitest';
import { parseSrt, serializeTxt, serializeVtt } from './srt';

describe('subtitle sidecars', () => {
  const cues = [{ id: 'cue-1', start: 1.25, end: 3.5, text: 'Respuesta pronta.' }];

  it('serializes VTT with web timestamps', () => {
    const vtt = serializeVtt(cues);
    expect(vtt).toContain('WEBVTT');
    expect(vtt).toContain('00:00:01.250 --> 00:00:03.500');
  });

  it('exports a plain text sidecar and parses the SRT contract', () => {
    expect(serializeTxt(cues)).toBe('Respuesta pronta.');
    expect(parseSrt('1\n00:00:01,250 --> 00:00:03,500\nRespuesta pronta.')).toEqual([{ ...cues[0], id: 'srt-1' }]);
  });
});
