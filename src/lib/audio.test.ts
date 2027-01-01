import { describe, expect, it } from 'vitest';
import { isSilentWaveform, waveformFromSamples, waveformPeak } from './audio';

describe('audio inspection helpers', () => {
  it('compresses real samples into normalized waveform buckets', () => {
    const waveform = waveformFromSamples([0, .2, -.8, .4, 0, .1], 3);
    expect(waveform).toEqual([.2, .8, .1]);
    expect(waveformPeak(waveform)).toBe(.8);
    expect(isSilentWaveform(waveform)).toBe(false);
  });

  it('detects a silent waveform without calling it audible', () => {
    expect(isSilentWaveform([0, .0001, .0005])).toBe(true);
  });
});
