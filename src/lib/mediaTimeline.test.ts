import { describe, expect, it } from 'vitest';
import {
  mediaSourceTimeAt,
  moveTimelineElement,
  normalizeMediaElement,
  splitMediaElement,
  timelineFrameDuration,
  trimTimelineElement,
} from './mediaTimeline';
import type { MediaAsset, TimelineElement } from '../types/project';

const asset: MediaAsset = {
  id: 'asset-video',
  name: 'Video de prueba',
  kind: 'video',
  mimeType: 'video/mp4',
  storageKey: 'media://asset-video',
  originalFileName: 'video.mp4',
  sizeBytes: 1024,
  importedAt: '2026-01-01T00:00:00.000Z',
  status: 'ready',
  duration: 10,
  width: 1920,
  height: 1080,
};

const element: TimelineElement = {
  id: 'element-video',
  instanceId: 'instance-video',
  kind: 'media',
  assetId: asset.id,
  name: asset.name,
  x: 50,
  y: 50,
  width: 80,
  height: 80,
  scale: 1,
  rotation: 0,
  opacity: 1,
  layer: 1,
  start: 2,
  end: 6,
  sourceStart: 1,
  sourceEnd: 5,
  speed: 2,
  fit: 'contain',
};

describe('media timeline editing', () => {
  it('snaps timeline values to the configured frame rate', () => {
    expect(timelineFrameDuration(25)).toBeCloseTo(0.04);
    expect(moveTimelineElement(element, 9.02, 10, 25)).toMatchObject({ start: 6, end: 10 });
  });

  it('moves a clip without changing its asset or source range', () => {
    const moved = moveTimelineElement(element, 0.17, 12, 30);
    expect(moved).toMatchObject({ assetId: asset.id, start: 0.16666666666666666, end: 4.166666666666667, sourceStart: 1, sourceEnd: 5, speed: 2 });
  });

  it('trims the start while preserving speed and mapping the source forward', () => {
    const trimmed = trimTimelineElement(element, 'start', 3, 12, asset, 30);
    expect(trimmed).toMatchObject({ start: 3, end: 6, sourceStart: 3, sourceEnd: 9, speed: 2, assetId: asset.id });
  });

  it('clamps the end to the real asset duration', () => {
    const shortAsset = { ...asset, duration: 6 };
    const trimmed = trimTimelineElement(element, 'end', 9, 12, shortAsset, 30);
    expect(trimmed.sourceEnd).toBe(6);
    expect(trimmed.end).toBeCloseTo(4.5);
    expect(trimmed.end - trimmed.start).toBeGreaterThanOrEqual(timelineFrameDuration(30));
  });

  it('splits at a frame boundary with contiguous source ranges', () => {
    const source = { ...element, start: 0, end: 4, sourceStart: 2, sourceEnd: 8, speed: 1.5 };
    const split = splitMediaElement(source, 2, asset, 30);
    expect(split).not.toBeNull();
    expect(split?.[0]).toMatchObject({ start: 0, end: 2, sourceStart: 2, sourceEnd: 5, assetId: asset.id });
    expect(split?.[1]).toMatchObject({ start: 2, end: 4, sourceStart: 5, sourceEnd: 8, assetId: asset.id });
    expect(mediaSourceTimeAt(source, 2, asset)).toBe(5);
  });

  it('rejects splits that would leave less than one frame on either side', () => {
    expect(splitMediaElement({ ...element, start: 0, end: 1 }, 1 / 60, asset, 30)).toBeNull();
    expect(splitMediaElement({ ...element, start: 0, end: 1 }, 1 - 1 / 60, asset, 30)).toBeNull();
  });

  it('normalizes a clip to the available source duration without changing the original asset', () => {
    const normalized = normalizeMediaElement({ ...element, end: 20, sourceStart: 8, sourceEnd: undefined, speed: 2 }, asset, 30);
    expect(normalized.assetId).toBe(asset.id);
    expect(normalized.sourceStart).toBe(8);
    expect(normalized.sourceEnd).toBe(10);
    expect(normalized.end - normalized.start).toBeCloseTo(1);
    expect(asset.duration).toBe(10);
  });
});
