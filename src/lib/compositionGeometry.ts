import type { Resolution } from '../types/project';

/**
 * Legacy scene coordinates are intentionally kept stable for existing
 * projects. The editor and renderer map this logical portrait canvas into
 * the active project canvas without stretching it.
 */
export const LEGACY_SCENE_VIEWBOX = { x: 0, y: 0, width: 100, height: 178 } as const;

export interface CompositionPoint {
  x: number;
  y: number;
}

export interface CompositionRect extends CompositionPoint {
  width: number;
  height: number;
}

export interface CompositionGeometry {
  canvasWidth: number;
  canvasHeight: number;
  logicalWidth: number;
  logicalHeight: number;
  scale: number;
  offsetX: number;
  offsetY: number;
  aspectRatio: number;
  logicalTransform: string;
}

const positiveDimension = (value: unknown, fallback: number) => {
  const numeric = Number(value);
  return Number.isFinite(numeric) && numeric > 0 ? Math.round(numeric) : fallback;
};

/** Resolve a persisted project resolution without changing the project data. */
export function resolveCompositionResolution(resolution?: Partial<Resolution> | null): Resolution {
  return {
    width: positiveDimension(resolution?.width, LEGACY_SCENE_VIEWBOX.width),
    height: positiveDimension(resolution?.height, LEGACY_SCENE_VIEWBOX.height),
  };
}

/**
 * Return the authoritative mapping between legacy scene units and the active
 * output canvas. `undefined` deliberately means the legacy 100×178 canvas so
 * small library thumbnails remain backward compatible.
 */
export function getCompositionGeometry(resolution?: Partial<Resolution> | null): CompositionGeometry {
  const canvas = resolveCompositionResolution(resolution);
  const logicalWidth = LEGACY_SCENE_VIEWBOX.width;
  const logicalHeight = LEGACY_SCENE_VIEWBOX.height;
  const scale = Math.min(canvas.width / logicalWidth, canvas.height / logicalHeight);
  const contentWidth = logicalWidth * scale;
  const contentHeight = logicalHeight * scale;
  const offsetX = (canvas.width - contentWidth) / 2;
  const offsetY = (canvas.height - contentHeight) / 2;
  return {
    canvasWidth: canvas.width,
    canvasHeight: canvas.height,
    logicalWidth,
    logicalHeight,
    scale,
    offsetX,
    offsetY,
    aspectRatio: canvas.width / canvas.height,
    logicalTransform: `translate(${offsetX} ${offsetY}) scale(${scale})`,
  };
}

export function logicalToCanvasPoint(point: CompositionPoint, geometry: CompositionGeometry): CompositionPoint {
  return {
    x: geometry.offsetX + point.x * geometry.scale,
    y: geometry.offsetY + point.y * geometry.scale,
  };
}

export function canvasToLogicalPoint(point: CompositionPoint, geometry: CompositionGeometry): CompositionPoint {
  return {
    x: (point.x - geometry.offsetX) / geometry.scale,
    y: (point.y - geometry.offsetY) / geometry.scale,
  };
}

export function logicalToCanvasRect(rect: CompositionRect, geometry: CompositionGeometry): CompositionRect {
  const point = logicalToCanvasPoint(rect, geometry);
  return {
    ...point,
    width: rect.width * geometry.scale,
    height: rect.height * geometry.scale,
  };
}

export function fitCompositionToViewport(viewportWidth: number, viewportHeight: number, aspectRatio: number): { width: number; height: number } {
  const width = Math.max(1, Number(viewportWidth) || 1);
  const height = Math.max(1, Number(viewportHeight) || 1);
  const ratio = Number.isFinite(aspectRatio) && aspectRatio > 0 ? aspectRatio : LEGACY_SCENE_VIEWBOX.width / LEGACY_SCENE_VIEWBOX.height;
  const fittedWidth = Math.min(width, height * ratio);
  return { width: fittedWidth, height: fittedWidth / ratio };
}

export function compositionAspectLabel(resolution?: Partial<Resolution> | null): string {
  const { width, height } = resolveCompositionResolution(resolution);
  const ratio = width / height;
  if (Math.abs(ratio - 9 / 16) < .01) return '9:16';
  if (Math.abs(ratio - 16 / 9) < .01) return '16:9';
  if (Math.abs(ratio - 1) < .01) return '1:1';
  return `${width}:${height}`;
}
