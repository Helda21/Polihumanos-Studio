import { describe, expect, it } from 'vitest';
import { demoProject } from '../data/demoProject';
import { parseProject } from './projectSchema';
import { mediaSourceTimeAt, moveTimelineElement, splitMediaElement, trimTimelineElement } from './mediaTimeline';
import type { MediaAsset, TimelineElement } from '../types/project';

const asset: MediaAsset = {
  id: 'd6b6-video', name: 'Fixture D6B6', kind: 'video', mimeType: 'video/mp4', storageKey: 'media://d6b6-video',
  originalFileName: 'fixture.mp4', sizeBytes: 12, width: 1080, height: 1920, duration: 4, orientation: 'portrait',
  importedAt: '2026-12-30T09:00:00.000Z', status: 'ready', dataUrl: 'media://d6b6-video',
};

const clip: TimelineElement = {
  id: 'd6b6-clip', instanceId: 'd6b6-clip:instance', kind: 'media', assetId: asset.id, name: 'Clip D6B6',
  x: 50, y: 89, width: 88, height: 150, scale: 1, rotation: 0, opacity: 1, layer: 1, start: 0, end: 3,
  sourceStart: 0, sourceEnd: 4, speed: 1.25, mediaRole: 'main', fit: 'contain', visible: true,
};

describe('D6B.6 acceptance contracts', () => {
  it('preserves editable media references through a project JSON save/reload', () => {
    const project = structuredClone(demoProject);
    project.mediaAssets = [asset];
    project.scenes[0].elements = [clip];

    const restored = parseProject(JSON.parse(JSON.stringify(project)));

    expect(restored.mediaAssets?.[0].id).toBe(asset.id);
    expect(restored.scenes[0].elements[0]).toMatchObject({ kind: 'media', assetId: asset.id, sourceStart: 0, sourceEnd: 4, speed: 1.25 });
  });

  it('keeps move, trim and split bounded by the real asset at a non-1 speed', () => {
    const moved = moveTimelineElement(clip, .5, 6, 30);
    const trimmed = trimTimelineElement(moved, 'end', 2.5, 6, asset, 30);
    const split = splitMediaElement(trimmed, trimmed.start + (trimmed.end - trimmed.start) / 2, asset, 30);

    expect(split).not.toBeNull();
    if (!split) throw new Error('La división del fixture D6B6 no produjo clips.');
    const [first, second] = split;
    if (!first || !second) throw new Error('La división del fixture D6B6 produjo un resultado incompleto.');
    expect(first.sourceEnd).toBe(second.sourceStart);
    expect(first.sourceEnd).toBeLessThanOrEqual(asset.duration ?? 0);
    expect(second.sourceEnd).toBeLessThanOrEqual(asset.duration ?? 0);
    expect(mediaSourceTimeAt(first, first.end, asset)).toBeCloseTo(mediaSourceTimeAt(second, second.start, asset), 3);
  });

  it('does not mutate the source project while preparing an edited acceptance snapshot', () => {
    const project = structuredClone(demoProject);
    project.mediaAssets = [asset];
    project.scenes[0].elements = [clip];
    const before = JSON.stringify(project);
    const edited = structuredClone(project);
    edited.scenes[0].elements[0] = moveTimelineElement(edited.scenes[0].elements[0], 1, edited.scenes[0].duration, edited.fps);

    expect(JSON.stringify(project)).toBe(before);
    expect(edited.scenes[0].elements[0].assetId).toBe(asset.id);
    expect(edited.scenes[0].elements[0].start).toBeGreaterThan(clip.start);
  });
});
