import { describe, expect, it } from 'vitest';
import { planTimelineGroupMove, snapTimelineToGuide } from './timelineSnapping';
import type { TimelineElement } from '../types/project';

const clip = (id: string, start: number, end: number, locked = false): TimelineElement => ({
  id, kind: 'text', name: id, x: 0, y: 0, scale: 1, rotation: 0, opacity: 1,
  layer: 1, start, end, locked,
});

describe('timeline magnetic snapping', () => {
  it('keeps all edits on the project frame grid when no guide is close', () => {
    expect(snapTimelineToGuide(1.014, 30, [], 0.1)).toEqual({ time: 1 });
  });

  it('snaps to the nearest frame-aligned clip edge inside the pixel tolerance', () => {
    expect(snapTimelineToGuide(1.04, 30, [1, 2], 0.08)).toEqual({ time: 1, guide: 1 });
  });

  it('does not jump to a distant guide', () => {
    expect(snapTimelineToGuide(1.2, 30, [1], 0.08)).toEqual({ time: 1.2 });
  });

  it('uses the closest guide when multiple edges are available', () => {
    expect(snapTimelineToGuide(1.92, 30, [1, 2], 0.12)).toEqual({ time: 2, guide: 2 });
  });

  it('ignores non-finite guide values and normalizes invalid tolerances', () => {
    expect(snapTimelineToGuide(0.51, 30, [Number.NaN, Number.POSITIVE_INFINITY], Number.NaN)).toEqual({ time: 0.5 });
  });

  it('moves selected clips by one common delta and preserves their gaps', () => {
    const plan = planTimelineGroupMove([clip('a', 1, 3), clip('b', 4, 6)], ['a', 'b'], 'a', 2, 10, 30, [], 0);
    expect(plan.moves).toEqual([{ id: 'a', start: 2 }, { id: 'b', start: 5 }]);
    expect(plan.delta).toBe(1);
  });

  it('clamps the whole selection to the scene edge without separating clips', () => {
    const plan = planTimelineGroupMove([clip('a', 1, 3), clip('b', 6, 9)], ['a', 'b'], 'a', 3, 10, 30, [], 0);
    expect(plan.moves).toEqual([{ id: 'a', start: 2 }, { id: 'b', start: 7 }]);
    expect(plan.delta).toBe(1);
  });

  it('leaves locked clips in place while moving the unlocked selection', () => {
    const plan = planTimelineGroupMove([clip('a', 1, 3), clip('b', 4, 6, true)], ['a', 'b'], 'a', 2, 10, 30, [], 0);
    expect(plan.moves).toEqual([{ id: 'a', start: 2 }]);
  });

  it('does not move a locked primary clip', () => {
    expect(planTimelineGroupMove([clip('a', 1, 3, true)], ['a'], 'a', 2, 10, 30, [], 0)).toEqual({ moves: [], delta: 0 });
  });
});
