import { describe, expect, it } from 'vitest';
import { amplitudeAtTime, characterAmplitude, lipSyncBehavior, lipSyncMouthState, smoothAmplitudeAtTime } from './lipSync';

describe('amplitude lip-sync helpers', () => {
  it('reads deterministic amplitude from the associated time window', () => {
    const track = { id: 'voice', name: 'voice', type: 'voice' as const, volume: 1, start: 2, end: 4 };
    expect(amplitudeAtTime(track, [0, .2, .7, .1], 2)).toBe(0);
    expect(amplitudeAtTime(track, [0, .2, .7, .1], 3)).toBe(.7);
    expect(amplitudeAtTime(track, [0, .2, .7, .1], 5)).toBe(0);
  });

  it('keeps mouth states honest and coarse-grained', () => {
    expect(lipSyncMouthState(0)).toBe('closed');
    expect(lipSyncMouthState(.1)).toBe('slightly-open');
    expect(lipSyncMouthState(.8)).toBe('open');
  });

  it('does not animate unassigned characters from a generic voice track', () => {
    const track = { id: 'voice', name: 'voice', type: 'voice' as const, volume: 1, start: 0, end: 2, waveform: [1] };
    const element = { id: 'character-1', instanceId: 'instance-1', kind: 'character' as const, assetId: 'citizen' as const, name: 'Ciudadano', x: 1, y: 1, scale: 1, rotation: 0, opacity: 1, layer: 1, start: 0, end: 2 };
    expect(characterAmplitude(element, [track], [], 1)).toBe(0);
  });

  it('smooths adjacent waveform samples and keeps speech behavior deterministic', () => {
    const track = { id: 'voice', name: 'voice', type: 'voice' as const, volume: 1, start: 0, end: 1 };
    expect(smoothAmplitudeAtTime(track, [0, 1, 0], .5, 1)).toBeCloseTo(1 / 3);
    expect(lipSyncBehavior(.7, 1.2, 4)).toEqual(lipSyncBehavior(.7, 1.2, 4));
    expect(lipSyncBehavior(0, 1.2, 4).gesture).toBe(0);
  });
});
