import { evaluateCamera } from './keyframes';
import type { CharacterAsset, Scene, TimelineElement } from '../types/project';
import { canvasToLogicalPoint, type CompositionGeometry, type CompositionPoint } from './compositionGeometry';

export interface ViewBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

export const SCENE_VIEWBOX: ViewBox = { x: 0, y: 0, width: 100, height: 178 };

export interface Point {
  x: number;
  y: number;
}

export interface CameraFrame {
  zoom: number;
  x: number;
  y: number;
}

export interface LocalBounds {
  x: number;
  y: number;
  width: number;
  height: number;
  renderScale: number;
}

const cameraDefaults = { wide: 1, medium: 1.02, close: 1.08, extreme: 1.18, detail: 1.3 } as const;

export function getCameraFrame(scene: Scene, time: number): CameraFrame {
  const config = evaluateCamera(scene.cameraConfig ?? { zoom: cameraDefaults[scene.camera], x: 0, y: 0, motion: 'none' as const, intensity: 0 }, time);
  const phase = scene.duration ? time / scene.duration : 0;
  let zoom = config.zoom;
  let x = config.x;
  let y = config.y;
  if (config.motion === 'push') zoom += config.intensity * .12 * phase;
  if (config.motion === 'pull') zoom -= config.intensity * .08 * phase;
  if (config.motion === 'pan-left') x -= config.intensity * 5 * phase;
  if (config.motion === 'pan-right') x += config.intensity * 5 * phase;
  if (config.motion === 'follow') x += Math.sin(phase * Math.PI) * config.intensity * 3;
  return { zoom: Math.max(.05, zoom), x, y };
}

export function cameraTransform(frame: CameraFrame): string {
  return `translate(${50 - 50 * frame.zoom + frame.x} ${89 - 89 * frame.zoom + frame.y}) scale(${frame.zoom})`;
}

export function sceneToCameraPoint(point: Point, frame: CameraFrame): Point {
  return {
    x: (point.x * frame.zoom) + (50 - 50 * frame.zoom + frame.x),
    y: (point.y * frame.zoom) + (89 - 89 * frame.zoom + frame.y),
  };
}

export function cameraToScenePoint(point: Point, frame: CameraFrame): Point {
  return {
    x: (point.x - (50 - 50 * frame.zoom + frame.x)) / frame.zoom,
    y: (point.y - (89 - 89 * frame.zoom + frame.y)) / frame.zoom,
  };
}

/** Convert browser coordinates into the SVG's own viewBox space. */
export function screenToSvgPoint(svg: SVGSVGElement, clientX: number, clientY: number, viewBox: ViewBox = SCENE_VIEWBOX): Point {
  const matrix = svg.getScreenCTM?.();
  if (matrix) {
    const point = new DOMPoint(clientX, clientY).matrixTransform(matrix.inverse());
    return { x: point.x, y: point.y };
  }
  const rect = svg.getBoundingClientRect();
  return {
    x: viewBox.x + ((clientX - rect.left) / Math.max(1, rect.width)) * viewBox.width,
    y: viewBox.y + ((clientY - rect.top) / Math.max(1, rect.height)) * viewBox.height,
  };
}

export function screenToLogicalPoint(svg: SVGSVGElement, clientX: number, clientY: number, geometry: CompositionGeometry): Point {
  const canvasPoint = screenToSvgPoint(svg, clientX, clientY, { x: 0, y: 0, width: geometry.canvasWidth, height: geometry.canvasHeight });
  return canvasToLogicalPoint(canvasPoint as CompositionPoint, geometry);
}

export function screenToScenePoint(svg: SVGSVGElement, frame: CameraFrame, clientX: number, clientY: number, geometry?: CompositionGeometry): Point {
  const point = geometry ? screenToLogicalPoint(svg, clientX, clientY, geometry) : screenToSvgPoint(svg, clientX, clientY);
  return cameraToScenePoint(point, frame);
}

export function screenDeltaToScene(svg: SVGSVGElement, frame: CameraFrame, start: Point, current: Point, geometry?: CompositionGeometry): Point {
  const startPoint = screenToScenePoint(svg, frame, start.x, start.y, geometry);
  const currentPoint = screenToScenePoint(svg, frame, current.x, current.y, geometry);
  return { x: currentPoint.x - startPoint.x, y: currentPoint.y - startPoint.y };
}

export function characterLocalBounds(character?: CharacterAsset): LocalBounds {
  const isMini = character?.variant === 'mini' || character?.id === 'poli-mini';
  // These are the canonical bounds of CharacterSvg. Mini is a distinct rig
  // around the same floor pivot, not an arbitrary scene-level offset.
  const fallback = isMini
    ? { x: 28, y: 44, width: 64, height: 130 }
    : { x: 13, y: -17, width: 94, height: 194 };
  return { ...(character?.visualBounds ?? fallback), renderScale: character?.renderScale ?? .24 };
}

export function elementLocalBounds(element: TimelineElement, character?: CharacterAsset, textBounds?: { width: number; height: number }): LocalBounds {
  if (element.kind === 'character') return characterLocalBounds(character);
  if (element.kind === 'text') {
    const width = textBounds?.width ?? element.boxWidth ?? 72;
    const height = textBounds?.height ?? element.boxHeight ?? 12;
    return { x: -width / 2, y: -height / 2, width, height, renderScale: 1 };
  }
  if (element.kind === 'shape') return { x: -10, y: -10, width: 20, height: 20, renderScale: 1 };
  if (element.kind === 'media') return { x: -(element.width ?? 72) / 2, y: -(element.height ?? 72) / 2, width: element.width ?? 72, height: element.height ?? 72, renderScale: 1 };
  return { x: -26, y: -26, width: 52, height: 52, renderScale: 1 };
}

export function elementTransform(element: TimelineElement, character?: CharacterAsset): string {
  if (element.kind === 'character') {
    const pivot = character?.pivot ?? { x: 60, y: 169 };
    return `translate(${element.x} ${element.y}) rotate(${element.rotation}) scale(${element.scale * characterLocalBounds(character).renderScale}) translate(${-pivot.x} ${-pivot.y})`;
  }
  const pivot = element.pivot ?? { x: 0, y: 0 };
  return `translate(${element.x} ${element.y}) translate(${pivot.x} ${pivot.y}) rotate(${element.rotation}) scale(${element.scale}) translate(${-pivot.x} ${-pivot.y})`;
}

export function isBoundsOutsideScene(element: TimelineElement, bounds: LocalBounds, character?: CharacterAsset): boolean {
  const scale = element.scale * bounds.renderScale;
  const pivot = element.kind === 'character' ? (character?.pivot ?? { x: 60, y: 169 }) : (element.pivot ?? { x: 0, y: 0 });
  const left = element.x + (bounds.x - pivot.x) * scale;
  const top = element.y + (bounds.y - pivot.y) * scale;
  return left < SCENE_VIEWBOX.x || top < SCENE_VIEWBOX.y || left + bounds.width * scale > SCENE_VIEWBOX.width || top + bounds.height * scale > SCENE_VIEWBOX.height;
}
