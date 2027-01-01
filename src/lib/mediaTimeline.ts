import type { MediaAsset, TimelineElement } from '../types/project';

/**
 * Temporal mapping shared by the browser preview, timeline gestures and the
 * Remotion composition. All values are seconds in the scene's local clock.
 */
export type TimelineTrimEdge = 'start' | 'end';

export function timelineFrameDuration(fps = 30): number {
  const safeFps = Number.isFinite(fps) && fps > 0 ? fps : 30;
  return 1 / safeFps;
}

export function snapTimelineTime(value: number, fps = 30): number {
  const safeValue = Number.isFinite(value) ? value : 0;
  const safeFps = Number.isFinite(fps) && fps > 0 ? fps : 30;
  return Math.round(safeValue * safeFps) / safeFps;
}

function assetDuration(asset?: MediaAsset): number | undefined {
  return asset?.duration !== undefined && Number.isFinite(asset.duration) && asset.duration > 0 ? asset.duration : undefined;
}

function clamp(value: number, minimum: number, maximum: number): number {
  return Math.max(minimum, Math.min(maximum, value));
}

export function mediaSourceStart(element: TimelineElement, asset?: MediaAsset): number {
  const raw = Math.max(0, element.sourceStart ?? 0);
  const duration = assetDuration(asset);
  return duration === undefined ? raw : Math.min(raw, Math.max(0, duration - 0.0001));
}

export function mediaSourceEnd(element: TimelineElement, asset?: MediaAsset): number {
  const sourceStart = mediaSourceStart(element, asset);
  const duration = assetDuration(asset);
  const fallback = duration ?? sourceStart + Math.max(0.001, (element.end - element.start) * mediaSpeed(element));
  const candidate = element.sourceEnd ?? fallback;
  if (duration === undefined) return Math.max(sourceStart + 0.0001, candidate);
  return Math.max(sourceStart, Math.min(duration, Math.max(sourceStart + 0.0001, candidate)));
}

export function mediaSpeed(element: TimelineElement): number {
  return Math.max(0.05, element.speed ?? 1);
}

export function mediaDuration(element: TimelineElement, asset?: MediaAsset): number {
  return Math.max(0.001, (mediaSourceEnd(element, asset) - mediaSourceStart(element, asset)) / mediaSpeed(element));
}

export function mediaSourceTimeAt(element: TimelineElement, sceneTime: number, asset?: MediaAsset): number {
  const sourceStart = mediaSourceStart(element, asset);
  const sourceEnd = mediaSourceEnd(element, asset);
  if (element.freezeFrame !== undefined) return Math.max(sourceStart, Math.min(sourceEnd, element.freezeFrame));
  const elapsed = Math.max(0, sceneTime - element.start) * mediaSpeed(element);
  return Math.max(sourceStart, Math.min(sourceEnd, sourceStart + elapsed));
}

export function isMediaActiveAt(element: TimelineElement, sceneTime: number): boolean {
  return element.kind === 'media' && element.visible !== false && sceneTime >= element.start && sceneTime <= element.end;
}

export function normalizeMediaElement(element: TimelineElement, asset?: MediaAsset, fps = 30): TimelineElement {
  const frame = timelineFrameDuration(fps);
  const sourceStart = mediaSourceStart(element, asset);
  const sourceEnd = mediaSourceEnd(element, asset);
  const speed = mediaSpeed(element);
  const availableDuration = Math.max(frame, (sourceEnd - sourceStart) / speed);
  const start = Math.max(0, Number.isFinite(element.start) ? element.start : 0);
  const requestedDuration = Math.max(frame, (Number.isFinite(element.end) ? element.end : start + frame) - start);
  const end = start + Math.min(requestedDuration, availableDuration);
  return {
    ...element,
    start,
    end: Math.max(start + frame, end),
    sourceStart,
    sourceEnd,
    speed,
    volume: element.volume ?? 1,
    width: element.width ?? 72,
    height: element.height ?? 72,
    fit: element.fit ?? 'contain',
    mediaRole: element.mediaRole ?? 'overlay',
  };
}

/** Move a clip without changing its source range or asset reference. */
export function moveTimelineElement(element: TimelineElement, requestedStart: number, sceneDuration: number, fps = 30): TimelineElement {
  const frame = timelineFrameDuration(fps);
  const safeSceneDuration = Math.max(frame, sceneDuration);
  const duration = clamp(Math.max(frame, element.end - element.start), frame, safeSceneDuration);
  const start = clamp(snapTimelineTime(requestedStart, fps), 0, Math.max(0, safeSceneDuration - duration));
  return { ...element, start, end: start + duration };
}

/**
 * Trim one edge while keeping the source mapping contiguous and bounded by
 * the real asset duration. The original media file is never changed.
 */
export function trimTimelineElement(element: TimelineElement, edge: TimelineTrimEdge, requestedTime: number, sceneDuration: number, asset?: MediaAsset, fps = 30): TimelineElement {
  const frame = timelineFrameDuration(fps);
  const safeSceneDuration = Math.max(frame, sceneDuration);
  const currentStart = clamp(snapTimelineTime(element.start, fps), 0, Math.max(0, safeSceneDuration - frame));
  const currentEnd = clamp(snapTimelineTime(element.end, fps), currentStart + frame, safeSceneDuration);
  if (element.kind !== 'media') {
    const next = edge === 'start'
      ? clamp(snapTimelineTime(requestedTime, fps), 0, currentEnd - frame)
      : clamp(snapTimelineTime(requestedTime, fps), currentStart + frame, safeSceneDuration);
    return edge === 'start' ? { ...element, start: next, end: currentEnd } : { ...element, start: currentStart, end: next };
  }

  const speed = mediaSpeed(element);
  const currentSourceStart = mediaSourceStart(element, asset);
  const currentSourceEnd = mediaSourceEnd(element, asset);
  const sourceLimit = assetDuration(asset) ?? Math.max(currentSourceEnd, currentSourceStart + frame * speed);
  const minimumSourceSpan = Math.max(0.0001, frame * speed);

  if (edge === 'start') {
    const nextStart = clamp(snapTimelineTime(requestedTime, fps), 0, currentEnd - frame);
    const nextSourceStart = clamp(currentSourceStart + (nextStart - currentStart) * speed, 0, Math.max(0, sourceLimit - minimumSourceSpan));
    const wantedSourceEnd = nextSourceStart + (currentEnd - nextStart) * speed;
    const nextSourceEnd = clamp(wantedSourceEnd, nextSourceStart + minimumSourceSpan, sourceLimit);
    const nextEnd = clamp(nextStart + (nextSourceEnd - nextSourceStart) / speed, nextStart + frame, safeSceneDuration);
    return { ...element, start: nextStart, end: nextEnd, sourceStart: nextSourceStart, sourceEnd: nextSourceEnd, speed };
  }

  const nextEnd = clamp(snapTimelineTime(requestedTime, fps), currentStart + frame, safeSceneDuration);
  const wantedSourceEnd = currentSourceEnd + (nextEnd - currentEnd) * speed;
  const nextSourceEnd = clamp(wantedSourceEnd, currentSourceStart + minimumSourceSpan, sourceLimit);
  const boundedEnd = clamp(currentStart + (nextSourceEnd - currentSourceStart) / speed, currentStart + frame, safeSceneDuration);
  return { ...element, start: currentStart, end: boundedEnd, sourceStart: currentSourceStart, sourceEnd: nextSourceEnd, speed };
}

export function splitMediaElement(element: TimelineElement, splitAt: number, asset?: MediaAsset, fps = 30): [TimelineElement, TimelineElement] | null {
  const frame = timelineFrameDuration(fps);
  if (element.kind !== 'media' || splitAt <= element.start + frame || splitAt >= element.end - frame) return null;
  const splitSourceTime = mediaSourceTimeAt(element, splitAt, asset);
  const first: TimelineElement = { ...element, end: splitAt, sourceEnd: splitSourceTime };
  const second: TimelineElement = {
    ...element,
    id: `${element.id}-split-${Math.round(splitAt * 1000)}`,
    instanceId: `${element.instanceId ?? element.id}-split-${Math.round(splitAt * 1000)}`,
    name: `${element.name} · tramo 2`,
    start: splitAt,
    sourceStart: splitSourceTime,
    // A split creates a new outgoing/incoming boundary. Do not silently
    // carry a dissolve that was attached to the original incoming clip.
    transitionIn: undefined,
  };
  return [first, second];
}

export function mediaSourceForAsset(asset: MediaAsset | undefined, quality: TimelineElement['proxyQuality'] = 'auto'): string | undefined {
  if (!asset) return undefined;
  if (quality && quality !== 'original' && quality !== 'auto') return asset.proxyKeys?.[quality] ?? asset.dataUrl;
  return asset.dataUrl ?? asset.storageKey;
}
