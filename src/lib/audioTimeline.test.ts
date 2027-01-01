import { describe, expect, it } from 'vitest';
import { audioFadeGainAt, shouldResyncAudioTransport } from './audioTimeline';
import type { AudioTrack } from '../types/project';

const track: AudioTrack = { id: 'audio', name: 'voz', type: 'voice', volume: 1, start: 2, end: 6, speed: 1, fadeIn: 1, fadeOut: 1 };

describe('audioFadeGainAt', () => {
  it('aplica entrada y salida de forma determinista', () => {
    expect(audioFadeGainAt(track, 0)).toBe(0);
    expect(audioFadeGainAt(track, .5)).toBeCloseTo(.5);
    expect(audioFadeGainAt(track, 2)).toBe(1);
    expect(audioFadeGainAt(track, 4)).toBe(0);
  });

  it('no produce valores fuera de rango', () => {
    expect(audioFadeGainAt(track, -1)).toBe(0);
    expect(audioFadeGainAt(track, 10)).toBe(0);
  });
});

describe('shouldResyncAudioTransport', () => {
  it('does not rewind voice during normal playback clock ticks', () => {
    expect(shouldResyncAudioTransport({ currentTime: .116, previousTime: .1, isPlaying: true, wasPlaying: true })).toBe(false);
  });

  it('seeks when playback starts or the user jumps on the timeline', () => {
    expect(shouldResyncAudioTransport({ currentTime: 2, previousTime: 2, isPlaying: true, wasPlaying: false })).toBe(true);
    expect(shouldResyncAudioTransport({ currentTime: 8, previousTime: 2, isPlaying: true, wasPlaying: true })).toBe(true);
    expect(shouldResyncAudioTransport({ currentTime: 1, previousTime: 4, isPlaying: true, wasPlaying: true })).toBe(true);
  });

  it('keeps the paused audio element at the scrubbed position', () => {
    expect(shouldResyncAudioTransport({ currentTime: 4.25, previousTime: 4.2, isPlaying: false, wasPlaying: false })).toBe(true);
  });
});
