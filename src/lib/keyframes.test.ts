import { describe, expect, it } from 'vitest';
import { evaluateElement, evaluateCamera, interpolateKeyframes, removeKeyframe, upsertKeyframe } from './keyframes';
import type { TimelineElement } from '../types/project';

const base: TimelineElement = { id: 'poli-instance-1', kind: 'character', assetId: 'poli', name: 'Poli Pro', x: 20, y: 120, scale: 1, rotation: 0, opacity: 1, layer: 1, start: 0, end: 4 };

describe('keyframe engine', () => {
  it('interpolates linear values and clamps before/after the range', () => {
    const keyframes = [{ time: 0, value: 20, easing: 'linear' as const }, { time: 2, value: 60, easing: 'linear' as const }];
    expect(interpolateKeyframes(keyframes, -1, 0)).toBe(20);
    expect(interpolateKeyframes(keyframes, 1, 0)).toBe(40);
    expect(interpolateKeyframes(keyframes, 3, 0)).toBe(60);
  });

  it('evaluates element and camera transforms in the same space used by render', () => {
    const animated = evaluateElement({ ...base, keyframes: { x: [{ time: 0, value: 20, easing: 'linear' }, { time: 4, value: 80, easing: 'linear' }] } }, 2);
    const camera = evaluateCamera({ zoom: 1, x: 0, y: 0, motion: 'none', intensity: 0, keyframes: { zoom: [{ time: 0, value: 1, easing: 'linear' }, { time: 2, value: 1.2, easing: 'ease-out' }] } }, 1);
    expect(animated.x).toBe(50);
    expect(camera.zoom).toBeGreaterThan(1);
  });

  it('upserts and removes a keyframe at a stable time', () => {
    const first = upsertKeyframe(undefined, 1.23456, 20);
    const updated = upsertKeyframe(first, 1.234, 40, 'ease-in');
    expect(updated).toHaveLength(1);
    expect(updated[0]).toMatchObject({ time: 1.234, value: 40, easing: 'ease-in' });
    expect(removeKeyframe(updated, 1.23)).toEqual([]);
  });
});
