import { describe, expect, it } from 'vitest';
import { demoProject } from '../data/demoProject';
import type { AudioAsset, Project } from '../types/project';
import { validateProjectRenderReadiness } from './projectRenderReadiness';

const makeProject = (): Project => structuredClone(demoProject);

const makeAudio = (): AudioAsset => ({
  id: 'readiness-audio',
  name: 'Voz local de prueba',
  kind: 'voice',
  mimeType: 'audio/wav',
  dataUrl: 'data:audio/wav;base64,fixture',
  duration: 6,
  sizeBytes: 128,
  createdAt: '2026-12-29T12:00:00.000Z',
  source: 'imported',
  silent: false,
});

describe('project render readiness', () => {
  it('accepts the native demo project without mutating it', () => {
    const project = makeProject();
    const before = structuredClone(project);
    const result = validateProjectRenderReadiness(project, { rendererAvailable: true });

    expect(result.ok).toBe(true);
    expect(result.durationInFrames).toBe(project.duration * project.fps);
    expect(result.expectedStreams).toEqual({ video: true, audio: false });
    expect(project).toEqual(before);
  });

  it('blocks a media layer whose asset is absent or not materialized', () => {
    const project = makeProject();
    project.mediaAssets = [];
    project.scenes[0].elements.push({
      id: 'missing-media-layer',
      instanceId: 'missing-media-layer:instance',
      kind: 'media',
      assetId: 'missing-media',
      name: 'Medio ausente',
      x: 50,
      y: 89,
      width: 90,
      height: 150,
      scale: 1,
      rotation: 0,
      opacity: 1,
      layer: 2,
      start: 0,
      end: 2,
      mediaRole: 'main',
      fit: 'contain',
      speed: 1,
      visible: true,
    });

    const result = validateProjectRenderReadiness(project, { rendererAvailable: true });

    expect(result.ok).toBe(false);
    expect(result.errors.some((issue) => issue.code === 'MEDIA_ASSET_REFERENCE_MISSING')).toBe(true);
  });

  it('blocks invalid source ranges and silent audio before rendering', () => {
    const project = makeProject();
    const audio = makeAudio();
    audio.silent = true;
    project.audioAssets = [audio];
    project.audioTracks = [{ id: 'readiness-track', name: 'Narración', type: 'voice', assetId: audio.id, volume: 1, start: 55, end: 57 }];
    project.scenes[0].elements[0] = { ...project.scenes[0].elements[0], start: -1, end: 0 };

    const result = validateProjectRenderReadiness(project, { rendererAvailable: true });

    expect(result.ok).toBe(false);
    expect(result.expectedStreams.audio).toBe(true);
    expect(result.errors.map((issue) => issue.code)).toEqual(expect.arrayContaining([
      'TIMELINE_RANGE_INVALID',
      'AUDIO_ASSET_SILENT',
      'AUDIO_TRACK_RANGE_INVALID',
    ]));
  });

  it('requires the local Remotion renderer when requested', () => {
    const result = validateProjectRenderReadiness(makeProject(), { rendererAvailable: false });

    expect(result.ok).toBe(false);
    expect(result.errors.some((issue) => issue.code === 'REMOTION_DEPENDENCY_UNAVAILABLE')).toBe(true);
  });
});
