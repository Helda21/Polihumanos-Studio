import { describe, expect, it } from 'vitest';
import { compositionAspectLabel, canvasToLogicalPoint, fitCompositionToViewport, getCompositionGeometry, logicalToCanvasPoint, logicalToCanvasRect } from './compositionGeometry';

describe('composition geometry', () => {
  it('uses the actual project canvas while preserving the legacy logical scene', () => {
    const geometry = getCompositionGeometry({ width: 1920, height: 1080 });
    expect(geometry.canvasWidth).toBe(1920);
    expect(geometry.canvasHeight).toBe(1080);
    expect(geometry.logicalWidth).toBe(100);
    expect(geometry.logicalHeight).toBe(178);
    expect(geometry.offsetX).toBeGreaterThan(0);
    expect(geometry.offsetY).toBe(0);
  });

  it('round-trips logical coordinates in vertical, landscape and square formats', () => {
    for (const resolution of [{ width: 1080, height: 1920 }, { width: 1920, height: 1080 }, { width: 1080, height: 1080 }]) {
      const geometry = getCompositionGeometry(resolution);
      const point = { x: 50, y: 89 };
      const restored = canvasToLogicalPoint(logicalToCanvasPoint(point, geometry), geometry);
      expect(restored.x).toBeCloseTo(point.x, 8);
      expect(restored.y).toBeCloseTo(point.y, 8);
    }
  });

  it('maps media rectangles without changing their aspect ratio', () => {
    const geometry = getCompositionGeometry({ width: 1920, height: 1080 });
    const rect = logicalToCanvasRect({ x: 50, y: 89, width: 40, height: 80 }, geometry);
    expect(rect.width / rect.height).toBeCloseTo(.5, 8);
    expect(rect.x).toBeGreaterThan(0);
    expect(rect.x + rect.width).toBeLessThan(geometry.canvasWidth);
  });

  it('fits the active format inside the editor viewport', () => {
    expect(fitCompositionToViewport(1000, 600, 16 / 9)).toEqual({ width: 1000, height: 562.5 });
    expect(fitCompositionToViewport(1000, 600, 1)).toEqual({ width: 600, height: 600 });
  });

  it('labels the three supported formats', () => {
    expect(compositionAspectLabel({ width: 1080, height: 1920 })).toBe('9:16');
    expect(compositionAspectLabel({ width: 1920, height: 1080 })).toBe('16:9');
    expect(compositionAspectLabel({ width: 1080, height: 1080 })).toBe('1:1');
  });
});
