import { describe, expect, it } from 'vitest';
import { clampLayerValue, RECORDING_TEMPLATES, recordingCanvasSize, recordingLayerFrame, recordingPresetState, templateToPreset } from './recordingComposition';

describe('recordingComposition', () => {
  it('ships the seven requested recording templates', () => {
    expect(RECORDING_TEMPLATES.map((template) => template.template)).toEqual([
      'full-screen', 'tutorial', 'monologue-vertical', 'tech-presentation', 'poli-acompania', 'educational', 'documentary',
    ]);
  });

  it('clamps layer controls and creates a persistent preset', () => {
    expect(clampLayerValue(120, 0, 100)).toBe(100);
    expect(clampLayerValue(-1, 0, 100)).toBe(0);
    const preset = templateToPreset(RECORDING_TEMPLATES[0], 'scene-1', '2026-11-18T00:00:00.000Z');
    expect(preset).toMatchObject({ id: 'scene-1', name: 'Pantalla completa', createdAt: '2026-11-18T00:00:00.000Z' });
  });

  it('uses a real canvas size for each recording aspect', () => {
    expect(recordingCanvasSize({ width: 1920, height: 1080 }, 'horizontal')).toEqual({ width: 1920, height: 1080 });
    expect(recordingCanvasSize({ width: 1920, height: 1080 }, 'vertical')).toEqual({ width: 1080, height: 1920 });
    expect(recordingCanvasSize({ width: 1920, height: 1080 }, 'square')).toEqual({ width: 1080, height: 1080 });
  });

  it('makes Monólogo vertical a full-frame, persisted camera composition', () => {
    const preset = templateToPreset(RECORDING_TEMPLATES.find((template) => template.template === 'monologue-vertical')!, 'scene-vertical');
    expect(preset).toMatchObject({ aspect: 'vertical', cameraFit: 'cover', cameraFullFrame: true, screenVisible: false, cameraVisible: true });
    const frame = recordingLayerFrame({ x: 50, y: 50, scale: 1, fullFrame: true }, 1080, 1920);
    expect(frame).toEqual({ x: 0, y: 0, width: 1080, height: 1920 });
  });

  it('derives one atomic preset state for layers, sources, format and z-order', () => {
    const preset = templateToPreset(RECORDING_TEMPLATES.find((template) => template.template === 'monologue-vertical')!, 'scene-vertical');
    const state = recordingPresetState(preset);
    expect(state).toMatchObject({ aspect: 'vertical', screenEnabled: false, cameraEnabled: true, microphoneEnabled: true, systemAudio: false, selectedLayerId: 'camera' });
    expect(state.layers.map((layer) => `${layer.id}:${layer.visible}`)).toEqual(['background:true', 'screen:false', 'camera:true', 'poli:false', 'title:true']);
  });

  it('keeps a regular PiP frame proportional while preserving its position and scale', () => {
    const frame = recordingLayerFrame({ x: 80, y: 75, scale: .5, fullFrame: false }, 1920, 1080);
    expect(frame.width / frame.height).toBeCloseTo(1.35);
    expect(frame.x + frame.width / 2).toBeCloseTo(1536);
    expect(frame.y + frame.height / 2).toBeCloseTo(810);
  });
});
