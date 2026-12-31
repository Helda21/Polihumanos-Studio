import { describe, expect, it } from 'vitest';
import { resolveAnchors } from './anchors';
import type { TimelineElement } from '../types/project';

const element = (overrides: Partial<TimelineElement>): TimelineElement => ({
  id: 'element', kind: 'object', name: 'Elemento', x: 50, y: 100, scale: 1, rotation: 0, opacity: 1, layer: 1, start: 0, end: 5, ...overrides,
});

describe('anchor resolution', () => {
  it('snaps a child to the selected parent anchor', () => {
    const parent = element({ id: 'citizen', kind: 'character', name: 'Ciudadana', x: 40, y: 120, scale: 1 });
    const child = element({ id: 'document', name: 'Documento', x: 10, y: 10, anchor: { enabled: true, parentId: 'citizen', parentAnchor: 'hand', selfAnchor: 'document' } });
    const [resolvedParent, resolvedChild] = resolveAnchors([parent, child]);
    expect(resolvedParent.x).toBe(40);
    expect(resolvedChild.x).toBe(48);
    expect(resolvedChild.y).toBe(110);
  });

  it('leaves free elements unchanged', () => {
    const free = element({ x: 22, y: 44 });
    expect(resolveAnchors([free])[0]).toEqual(free);
  });
});
