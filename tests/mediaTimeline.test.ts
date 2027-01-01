import { describe, expect, it } from 'vitest';
import { mediaSourceTimeAt, normalizeMediaElement, splitMediaElement } from '../src/lib/mediaTimeline';
import type { MediaAsset, TimelineElement } from '../src/types/project';

const asset: MediaAsset = {
  id: 'media-1', name: 'demo.mp4', kind: 'video', mimeType: 'video/mp4', storageKey: 'media://media-1', originalFileName: 'demo.mp4', sizeBytes: 10, duration: 12, importedAt: new Date().toISOString(), status: 'ready',
};
const element: TimelineElement = { id: 'layer-1', instanceId: 'instance-1', kind: 'media', assetId: asset.id, name: 'Demo', x: 50, y: 89, width: 80, height: 80, scale: 1, rotation: 0, opacity: 1, layer: 1, start: 2, end: 8, sourceStart: 1, sourceEnd: 7, speed: 1, volume: 1 };

describe('media timeline mapping', () => {
  it('maps scene time to source time and clamps trims', () => {
    expect(mediaSourceTimeAt(element, 2, asset)).toBe(1);
    expect(mediaSourceTimeAt(element, 5, asset)).toBe(4);
    expect(mediaSourceTimeAt({ ...element, speed: 2 }, 5, asset)).toBe(7);
    expect(mediaSourceTimeAt(element, 99, asset)).toBe(7);
  });

  it('normalizes default media properties without changing the source asset', () => {
    const normalized = normalizeMediaElement({ ...element, sourceEnd: undefined, width: undefined, height: undefined }, asset);
    expect(normalized.sourceStart).toBe(1);
    expect(normalized.sourceEnd).toBe(12);
    expect(normalized.width).toBe(72);
    expect(normalized.fit).toBe('contain');
  });

  it('splits nondestructively and preserves the source in point', () => {
    const split = splitMediaElement(element, 5, asset);
    expect(split?.[0].end).toBe(5);
    expect(split?.[0].sourceEnd).toBe(4);
    expect(split?.[1].start).toBe(5);
    expect(split?.[1].sourceStart).toBe(4);
    expect(split?.[1].assetId).toBe(asset.id);
  });
});
