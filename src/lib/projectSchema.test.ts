import { describe, expect, it } from 'vitest';
import { demoProject } from '../data/demoProject';
import { poli20PresentationProject } from '../data/poli20Project';
import { parseProject, projectSchema } from './projectSchema';

describe('Polihumanos project schema', () => {
  it('validates the real demo episode', () => {
    expect(projectSchema.safeParse(demoProject).success).toBe(true);
    expect(parseProject(demoProject).duration).toBe(56);
  });

  it('rejects an unknown schema version', () => {
    const invalid = { ...demoProject, schemaVersion: '9.9.9' };
    expect(projectSchema.safeParse(invalid).success).toBe(false);
  });

  it('migrates a v0.1 project without losing its scenes', () => {
    const legacy = { ...demoProject, schemaVersion: '0.1.0' as const, exportConfig: { format: 'mp4' as const, includeSubtitles: true, quality: 'standard' as const } };
    const migrated = parseProject(legacy);
    expect(migrated.schemaVersion).toBe('0.4.0');
    expect(migrated.scenes).toHaveLength(7);
    expect(migrated.exportConfig.subtitleConfig?.burnIn).toBe(true);
    expect(migrated.audioMix.masterVolume).toBe(1);
  });

  it('preserves editor text styling and Poli variants', () => {
    const sourceScene = demoProject.scenes[0];
    const sourceText = sourceScene.elements.find((element) => element.kind === 'text');
    const candidate = {
      ...demoProject,
      scenes: [{ ...sourceScene, elements: sourceScene.elements.map((element) => element.id === sourceText?.id ? { ...element, boxWidth: 72, boxHeight: 16, fontFamily: 'DM Sans', background: '#10252f', entryAnimation: 'slide-up' as const, stylePreset: 'headline' as const } : element) }, ...demoProject.scenes.slice(1)],
    };
    const parsed = parseProject(candidate);
    expect(parsed.characters.find((character) => character.id === 'poli')?.variant).toBe('pro');
    expect(parsed.characters.find((character) => character.id === 'poli-mini')?.variant).toBe('mini');
    expect(parsed.scenes[0].elements.find((element) => element.id === sourceText?.id)?.entryAnimation).toBe('slide-up');
    expect(parsed.scenes[0].elements.every((element) => Boolean(element.instanceId))).toBe(true);
  });

  it('rejects a character instance whose assetId is not registered', () => {
    const invalid = { ...demoProject, scenes: demoProject.scenes.map((scene, index) => index === 0 ? { ...scene, elements: scene.elements.map((element, elementIndex) => elementIndex === 0 ? { ...element, assetId: 'poli-does-not-exist' } : element) } : scene) };
    expect(() => parseProject(invalid)).toThrow(/Personaje desconocido/);
  });

  it('validates the independent POLI 2.0 presentation project', () => {
    const parsed = parseProject(poli20PresentationProject);
    expect(parsed.duration).toBe(18);
    expect(parsed.resolution).toEqual({ width: 1080, height: 1920 });
    expect(parsed.scenes.flatMap((scene) => scene.elements).filter((element) => element.assetId === 'poli-mini')).toHaveLength(3);
    expect(parsed.scenes[3].elements.find((element) => element.name === 'Cierre oficial')?.text).toContain('Somos Polihumanos.');
  });

  it('validates media layers only when their source asset is registered', () => {
    const asset = { id: 'schema-video', name: 'video local', kind: 'video' as const, mimeType: 'video/mp4', storageKey: 'project/demo/schema-video', originalFileName: 'video.mp4', sizeBytes: 128, duration: 4, width: 1080, height: 1920, importedAt: new Date().toISOString(), status: 'ready' as const };
    const scene = demoProject.scenes[0];
    const candidate = { ...demoProject, mediaAssets: [asset], scenes: [{ ...scene, elements: [...scene.elements, { id: 'schema-layer', instanceId: 'schema-layer', kind: 'media' as const, assetId: asset.id, name: asset.name, x: 50, y: 89, width: 72, height: 128, scale: 1, rotation: 0, opacity: 1, layer: 99, start: 0, end: 4 }] }, ...demoProject.scenes.slice(1)] };
    expect(parseProject(candidate).scenes[0].elements.find((element) => element.id === 'schema-layer')?.kind).toBe('media');
    expect(() => parseProject({ ...candidate, scenes: [{ ...candidate.scenes[0], elements: candidate.scenes[0].elements.map((element) => element.id === 'schema-layer' ? { ...element, assetId: 'missing-media' } : element) }, ...candidate.scenes.slice(1)] })).toThrow(/MediaAsset desconocido/);
  });
});
