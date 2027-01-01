import type { MediaClipTransition, TimelineElement } from '../types/project';
import { timelineFrameDuration } from './mediaTimeline';

export interface ActiveMediaTransition {
  incoming: TimelineElement;
  outgoing: TimelineElement;
  boundary: number;
  duration: number;
  progress: number;
  outgoingOpacity: number;
  incomingOpacity: number;
  outgoingTime: number;
  incomingTime: number;
}

const finitePositive = (value: number | undefined): number | undefined => (
  value !== undefined && Number.isFinite(value) && value > 0 ? value : undefined
);

const clamp = (value: number, minimum: number, maximum: number) => Math.max(minimum, Math.min(maximum, value));

/** Return the nearest visual clip that ends at the incoming clip's boundary. */
export function findPreviousMediaClip(elements: TimelineElement[], incoming: TimelineElement, fps = 30): TimelineElement | undefined {
  const frame = timelineFrameDuration(fps);
  return elements
    .filter((element) => element.id !== incoming.id && element.kind === 'media' && element.visible !== false)
    .filter((element) => element.start < incoming.start && Math.abs(element.end - incoming.start) <= frame + 0.0001)
    .sort((left, right) => right.end - left.end)[0];
}

/**
 * Clamp a requested dissolve to the actual clip durations. A transition that
 * cannot fit for at least one frame is disabled instead of creating a gap.
 */
export function mediaTransitionDuration(transition: MediaClipTransition | undefined, outgoing: TimelineElement, incoming: TimelineElement, fps = 30): number {
  if (!transition || transition.type !== 'dissolve') return 0;
  const frame = timelineFrameDuration(fps);
  const requested = finitePositive(transition.duration);
  if (!requested) return 0;
  const maximum = Math.min(requested, Math.max(0, outgoing.end - outgoing.start), Math.max(0, incoming.end - incoming.start));
  return maximum >= frame ? maximum : 0;
}

/**
 * Resolve the independent clips visible during a virtual incoming dissolve.
 * Both preview and Remotion call this function, so no renderer invents its
 * own timing rule.
 */
export function activeMediaTransition(elements: TimelineElement[], sceneTime: number, fps = 30): ActiveMediaTransition | undefined {
  const incomingCandidates = elements
    .filter((element) => element.kind === 'media' && element.visible !== false && element.transitionIn?.type === 'dissolve')
    .sort((left, right) => left.start - right.start);
  for (const incoming of incomingCandidates) {
    const outgoing = findPreviousMediaClip(elements, incoming, fps);
    if (!outgoing) continue;
    const duration = mediaTransitionDuration(incoming.transitionIn, outgoing, incoming, fps);
    if (!duration) continue;
    const boundary = incoming.start;
    if (sceneTime < boundary || sceneTime > boundary + duration) continue;
    const progress = clamp((sceneTime - boundary) / duration, 0, 1);
    return {
      incoming,
      outgoing,
      boundary,
      duration,
      progress,
      outgoingOpacity: 1 - progress,
      incomingOpacity: progress,
      // The outgoing clip is held on its last frame while the incoming clip
      // starts at its normal timeline/source mapping.
      outgoingTime: Math.max(outgoing.start, outgoing.end - timelineFrameDuration(fps)),
      incomingTime: sceneTime,
    };
  }
  return undefined;
}
