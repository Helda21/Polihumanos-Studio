import { snapTimelineTime } from './mediaTimeline';
import type { TimelineElement } from '../types/project';

export interface TimelineSnapResult {
  time: number;
  guide?: number;
}

export interface TimelineMovePlan {
  moves: Array<{ id: string; start: number }>;
  delta: number;
  guide?: number;
}

/** Snap to project frames first, then optionally to the closest timeline guide. */
export function snapTimelineToGuide(
  requestedTime: number,
  fps: number,
  guideTimes: number[],
  toleranceSeconds: number,
): TimelineSnapResult {
  const frameTime = snapTimelineTime(requestedTime, fps);
  const tolerance = Math.max(0, Number.isFinite(toleranceSeconds) ? toleranceSeconds : 0);
  const nearest = guideTimes
    .filter(Number.isFinite)
    .map((guide) => snapTimelineTime(guide, fps))
    .map((guide) => ({ guide, distance: Math.abs(guide - frameTime) }))
    .filter(({ distance }) => distance <= tolerance)
    .sort((left, right) => left.distance - right.distance)[0];

  return nearest ? { time: nearest.guide, guide: nearest.guide } : { time: frameTime };
}

/** Keep a selected set together and clamp the same delta for every unlocked clip. */
export function planTimelineGroupMove(
  sceneElements: TimelineElement[],
  selectedIds: string[],
  primaryId: string,
  requestedPrimaryStart: number,
  sceneDuration: number,
  fps: number,
  guideTimes: number[],
  toleranceSeconds: number,
): TimelineMovePlan {
  const primary = sceneElements.find((element) => element.id === primaryId);
  if (!primary || primary.locked) return { moves: [], delta: 0 };
  const selection = new Set(selectedIds);
  selection.add(primaryId);
  const moving = sceneElements.filter((element) => selection.has(element.id) && !element.locked);
  if (!moving.length) return { moves: [], delta: 0 };

  const snapped = snapTimelineToGuide(requestedPrimaryStart, fps, guideTimes, toleranceSeconds);
  const requestedDelta = snapped.time - primary.start;
  const minimumDelta = Math.max(...moving.map((element) => -element.start));
  const maximumDelta = Math.min(...moving.map((element) => sceneDuration - element.end));
  const delta = Math.max(minimumDelta, Math.min(maximumDelta, requestedDelta));
  const canReportGuide = snapped.guide !== undefined && Math.abs(delta - requestedDelta) <= 1 / Math.max(1, fps);
  return {
    moves: moving.map((element) => ({ id: element.id, start: snapTimelineTime(element.start + delta, fps) })),
    delta,
    ...(canReportGuide ? { guide: snapped.guide } : {}),
  };
}
