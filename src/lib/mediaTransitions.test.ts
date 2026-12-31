import { describe, expect, it } from 'vitest';
import { activeMediaTransition, findPreviousMediaClip, mediaTransitionDuration } from './mediaTransitions';
import type { TimelineElement } from '../types/project';

const clip = (id: string, start: number, end: number, layer: number): TimelineElement => ({
  id, instanceId: id, kind: 'media', assetId: `${id}-asset`, name: id, x: 50, y: 50, width: 80, height: 80,
  scale: 1, rotation: 0, opacity: 1, layer, start, end, sourceStart: 0, sourceEnd: end - start,
});

describe('media clip transitions', () => {
  it('only pairs clips that meet at the same boundary', () => {
    const first = clip('first', 0, 2, 1);
    const incoming = { ...clip('incoming', 2, 5, 2), transitionIn: { type: 'dissolve' as const, duration: .5 } };
    expect(findPreviousMediaClip([first, incoming], incoming, 30)?.id).toBe('first');
    expect(findPreviousMediaClip([first, { ...incoming, start: 2.2 }], { ...incoming, start: 2.2 }, 30)).toBeUndefined();
  });

  it('clamps a dissolve to the durations of both clips', () => {
    const first = clip('first', 0, 1.2, 1);
    const incoming = clip('incoming', 1.2, 1.5, 2);
    expect(mediaTransitionDuration({ type: 'dissolve', duration: 2 }, first, incoming, 30)).toBeCloseTo(.3);
    expect(mediaTransitionDuration({ type: 'cut', duration: 2 }, first, incoming, 30)).toBe(0);
  });

  it('fades outgoing and incoming clips at the same timeline boundary', () => {
    const first = clip('first', 0, 2, 1);
    const incoming = { ...clip('incoming', 2, 5, 2), transitionIn: { type: 'dissolve' as const, duration: 1 } };
    const start = activeMediaTransition([first, incoming], 2, 30);
    const middle = activeMediaTransition([first, incoming], 2.5, 30);
    const end = activeMediaTransition([first, incoming], 3, 30);
    expect(start).toMatchObject({ outgoingOpacity: 1, incomingOpacity: 0, incomingTime: 2 });
    expect(start?.outgoingTime).toBeCloseTo(2 - 1 / 30);
    expect(middle).toMatchObject({ outgoingOpacity: .5, incomingOpacity: .5, incomingTime: 2.5 });
    expect(middle?.outgoingTime).toBeCloseTo(2 - 1 / 30);
    expect(end).toMatchObject({ outgoingOpacity: 0, incomingOpacity: 1 });
  });

  it('does not alter clip ranges or activate a transition after a gap', () => {
    const first = clip('first', 0, 2, 1);
    const incoming = { ...clip('incoming', 2, 5, 2), transitionIn: { type: 'dissolve' as const, duration: .5 } };
    const gapClip = { ...incoming, id: 'gap', start: 2.5, end: 5.5 };
    expect(activeMediaTransition([first, gapClip], 2.6, 30)).toBeUndefined();
    expect(incoming).toMatchObject({ start: 2, end: 5, assetId: 'incoming-asset' });
  });
});
