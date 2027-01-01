import type { CameraConfig, Keyframe, KeyframeProperty, TimelineElement } from '../types/project';

const clamp = (value: number, min = 0, max = 1) => Math.max(min, Math.min(max, value));

export function easeProgress(progress: number, easing: Keyframe['easing']): number {
  const t = clamp(progress);
  if (easing === 'ease-in') return t * t;
  if (easing === 'ease-out') return 1 - ((1 - t) * (1 - t));
  if (easing === 'ease-in-out') return t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
  return t;
}

export function interpolateKeyframes(keyframes: Keyframe[] | undefined, time: number, fallback: number): number {
  if (!keyframes?.length) return fallback;
  const ordered = keyframes.slice().sort((a, b) => a.time - b.time);
  if (time <= ordered[0].time) return ordered[0].value;
  const last = ordered[ordered.length - 1];
  if (time >= last.time) return last.value;
  const rightIndex = ordered.findIndex((keyframe) => keyframe.time >= time);
  const right = ordered[Math.max(1, rightIndex)];
  const left = ordered[Math.max(0, rightIndex - 1)];
  const span = Math.max(.0001, right.time - left.time);
  const progress = easeProgress((time - left.time) / span, right.easing);
  return left.value + (right.value - left.value) * progress;
}

export function evaluateElement(element: TimelineElement, time: number): TimelineElement {
  const keyframes = element.keyframes;
  if (!keyframes) return element;
  return {
    ...element,
    x: interpolateKeyframes(keyframes.x, time, element.x),
    y: interpolateKeyframes(keyframes.y, time, element.y),
    scale: interpolateKeyframes(keyframes.scale, time, element.scale),
    rotation: interpolateKeyframes(keyframes.rotation, time, element.rotation),
    opacity: clamp(interpolateKeyframes(keyframes.opacity, time, element.opacity)),
    volume: element.volume === undefined ? element.volume : clamp(interpolateKeyframes(keyframes.volume, time, element.volume)),
  };
}

export function evaluateElements(elements: TimelineElement[], time: number): TimelineElement[] {
  return elements.map((element) => evaluateElement(element, time));
}

export function evaluateCamera(config: CameraConfig, time: number): CameraConfig {
  if (!config.keyframes) return config;
  return {
    ...config,
    zoom: Math.max(.1, interpolateKeyframes(config.keyframes.zoom, time, config.zoom)),
    x: interpolateKeyframes(config.keyframes.x, time, config.x),
    y: interpolateKeyframes(config.keyframes.y, time, config.y),
  };
}

export function upsertKeyframe(keyframes: Keyframe[] | undefined, time: number, value: number, easing: Keyframe['easing'] = 'linear'): Keyframe[] {
  const next = (keyframes ?? []).filter((keyframe) => Math.abs(keyframe.time - time) > .01);
  next.push({ time: Number(Math.max(0, time).toFixed(3)), value: Number(value.toFixed(4)), easing });
  return next.sort((a, b) => a.time - b.time);
}

export function removeKeyframe(keyframes: Keyframe[] | undefined, time: number): Keyframe[] {
  return (keyframes ?? []).filter((keyframe) => Math.abs(keyframe.time - time) > .01);
}

export function keyframeValue(element: TimelineElement, property: KeyframeProperty, time: number): number {
  return interpolateKeyframes(element.keyframes?.[property], time, element[property] ?? (property === 'volume' ? 1 : 0));
}
