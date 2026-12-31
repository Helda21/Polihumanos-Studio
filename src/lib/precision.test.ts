import { describe, expect, it } from 'vitest';
import { characterLibrary } from '../data/library';
import { demoProject } from '../data/demoProject';
import type { TimelineElement } from '../types/project';
import { getCompositionGeometry } from './compositionGeometry';
import { cameraToScenePoint, elementLocalBounds, elementTransform, getCameraFrame, sceneToCameraPoint, screenToLogicalPoint } from './precision';

const characterElement = (assetId: 'poli' | 'poli-mini'): TimelineElement => ({ id: assetId, kind: 'character', assetId, name: assetId, x: 50, y: 130, scale: 1, rotation: 0, opacity: 1, layer: 1, start: 0, end: 4 });

describe('precision engine', () => {
  it('inverts scene and camera coordinates at zoom and offset', () => {
    const frame = { zoom: 1.35, x: 4, y: -3 };
    const source = { x: 28, y: 121 };
    const restored = cameraToScenePoint(sceneToCameraPoint(source, frame), frame);
    expect(restored.x).toBeCloseTo(source.x, 8);
    expect(restored.y).toBeCloseTo(source.y, 8);
  });

  it('evaluates the same camera frame used by the render transform', () => {
    const scene = demoProject.scenes[0];
    const frame = getCameraFrame(scene, scene.duration);
    expect(frame.zoom).toBeGreaterThan(scene.cameraConfig?.zoom ?? 1);
  });

  it('gives Poli Mini its own bounds and shared floor pivot', () => {
    const pro = characterLibrary.find((character) => character.id === 'poli');
    const mini = characterLibrary.find((character) => character.id === 'poli-mini');
    const proBounds = elementLocalBounds(characterElement('poli'), pro);
    const miniBounds = elementLocalBounds(characterElement('poli-mini'), mini);
    expect(miniBounds.width).toBeLessThan(proBounds.width);
    expect(miniBounds.height).toBeLessThan(proBounds.height);
    expect(elementTransform(characterElement('poli-mini'), mini)).toContain('translate(50 130)');
    expect(proBounds.renderScale).toBe(miniBounds.renderScale);
  });

  it('converts pointer coordinates through the active landscape canvas without changing scene units', () => {
    const geometry = getCompositionGeometry({ width: 1920, height: 1080 });
    const svg = {
      getScreenCTM: () => null,
      getBoundingClientRect: () => ({ left: 0, top: 0, width: 1920, height: 1080 }),
    } as unknown as SVGSVGElement;
    const center = screenToLogicalPoint(svg, 960, 540, geometry);
    expect(center.x).toBeCloseTo(50, 8);
    expect(center.y).toBeCloseTo(89, 8);
  });
});
