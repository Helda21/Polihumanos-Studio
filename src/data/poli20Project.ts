import { characterLibrary, objectLibrary, voiceProfileLibrary } from './library';
import type { Project, Scene, TimelineElement } from '../types/project';

const element = (partial: Partial<TimelineElement> & Pick<TimelineElement, 'kind' | 'name' | 'x' | 'y'>): TimelineElement => { const id = partial.id ?? `poli20-${partial.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`; return { id, instanceId: partial.instanceId ?? id, opacity: 1, rotation: 0, scale: 1, layer: 1, start: 0, end: 4.5, ...partial }; };

const scenes: Scene[] = [
  { id: 'poli20-scene-1', number: 1, title: 'Aparición', setting: 'newsroom', duration: 4.5, camera: 'medium', cameraConfig: { zoom: 1, x: 0, y: 0, motion: 'push', intensity: .35 }, transition: 'fade', narration: 'Hola, soy Poli.', elements: [
    element({ id: 'poli20-pro-1', kind: 'character', assetId: 'poli', name: 'Poli Pro', x: 50, y: 132, scale: 1.08, layer: 3, end: 4.5, expression: 'happy', motion: 'wave', keyframes: { x: [{ time: 0, value: 42, easing: 'ease-out' }, { time: 1.4, value: 50, easing: 'ease-in-out' }] } }),
    element({ id: 'poli20-title-1', kind: 'text', name: 'Saludo', x: 50, y: 22, scale: 1, layer: 5, end: 4.5, text: 'Hola, soy Poli.', color: '#F8F7F2', fontSize: 5.7, align: 'center', contentType: 'title', stylePreset: 'headline', background: '#101C30', boxWidth: 70, boxHeight: 15, padding: 2, entryAnimation: 'pop' }),
  ], subtitles: [] },
  { id: 'poli20-scene-2', number: 2, title: 'Dos escalas, una identidad', setting: 'university', duration: 4.5, camera: 'wide', cameraConfig: { zoom: 1, x: 0, y: 0, motion: 'none', intensity: 0 }, transition: 'cut', narration: 'Poli Pro y Poli Mini comparten el mismo lenguaje visual.', elements: [
    element({ id: 'poli20-pro-2', kind: 'character', assetId: 'poli', name: 'Poli Pro', x: 31, y: 132, scale: .86, layer: 3, end: 4.5, expression: 'happy', motion: 'present' }),
    element({ id: 'poli20-mini-2', kind: 'character', assetId: 'poli-mini', name: 'Poli Mini', x: 72, y: 135, scale: 1.16, layer: 3, end: 4.5, expression: 'curious', motion: 'wave' }),
    element({ id: 'poli20-title-2', kind: 'text', name: 'Identidad', x: 50, y: 18, scale: 1, layer: 5, end: 4.5, text: 'Un mismo lenguaje.\nDos maneras de acompañar.', color: '#101C30', fontSize: 4.3, align: 'center', contentType: 'education', stylePreset: 'highlight', background: '#FFC928', boxWidth: 84, boxHeight: 22, padding: 2, entryAnimation: 'slide-up' }),
  ], subtitles: [] },
  { id: 'poli20-scene-3', number: 3, title: 'Guardián del conocimiento', setting: 'park', duration: 4.5, camera: 'medium', cameraConfig: { zoom: 1.04, x: 0, y: 0, motion: 'push', intensity: .25 }, transition: 'fade', narration: 'Conocimiento, conciencia y humanidad.', elements: [
    element({ id: 'poli20-pro-3', kind: 'character', assetId: 'poli', name: 'Poli Pro', x: 38, y: 130, scale: .95, layer: 3, end: 4.5, expression: 'surprised', motion: 'present' }),
    element({ id: 'poli20-mini-3', kind: 'character', assetId: 'poli-mini', name: 'Poli Mini', x: 78, y: 137, scale: 1.12, layer: 3, end: 4.5, expression: 'happy', motion: 'celebrate' }),
    element({ id: 'poli20-title-3', kind: 'text', name: 'Manifiesto', x: 50, y: 21, scale: 1, layer: 5, end: 4.5, text: 'Conocimiento, conciencia\ny humanidad.', color: '#F8F7F2', fontSize: 4.8, align: 'center', contentType: 'education', stylePreset: 'headline', boxWidth: 86, boxHeight: 20, padding: 2, entryAnimation: 'fade' }),
  ], subtitles: [] },
  { id: 'poli20-scene-4', number: 4, title: 'Presentación oficial', setting: 'park', duration: 4.5, camera: 'wide', cameraConfig: { zoom: 1, x: 0, y: 0, motion: 'none', intensity: 0 }, transition: 'fade', narration: 'Somos Polihumanos.', elements: [
    element({ id: 'poli20-pro-4', kind: 'character', assetId: 'poli', name: 'Poli Pro', x: 31, y: 133, scale: .8, layer: 3, end: 4.5, expression: 'happy', motion: 'wave' }),
    element({ id: 'poli20-mini-4', kind: 'character', assetId: 'poli-mini', name: 'Poli Mini', x: 72, y: 138, scale: 1.1, layer: 3, end: 4.5, expression: 'happy', motion: 'wave' }),
    element({ id: 'poli20-title-4', kind: 'text', name: 'Cierre oficial', x: 50, y: 28, scale: 1, layer: 5, end: 4.5, text: 'Hola, soy Poli.\nConocimiento, conciencia y humanidad.\nSomos Polihumanos.', color: '#F8F7F2', fontSize: 3.8, align: 'center', contentType: 'credit', stylePreset: 'headline', background: '#101C30', boxWidth: 91, boxHeight: 35, padding: 3, lineHeight: 1.28, entryAnimation: 'slide-up' }),
  ], subtitles: [] },
];

export const poli20PresentationProject: Project = {
  schemaVersion: '0.3.3', id: 'project-poli20-official', name: 'POLI 2.0 — Presentación oficial', series: 'Polihumanos Studio', episode: 'Mascota oficial', description: 'Presentación de Poli 2.0, el pequeño guardián del conocimiento.', format: 'vertical', resolution: { width: 1080, height: 1920 }, fps: 30,
  duration: scenes.reduce((sum, scene) => sum + scene.duration, 0), scenes, characters: characterLibrary, objects: objectLibrary, assets: [], subtitles: [], audioTracks: [], audioAssets: [], voiceProfiles: voiceProfileLibrary, audioMix: { masterVolume: 1, normalize: true, ducking: true, duckingAmount: .35, maxPeak: .98 }, exportConfig: { format: 'mp4', includeSubtitles: false, includeAudio: false, quality: 'high', subtitleConfig: { showInPreview: false, burnIn: false, exportSidecar: false, maxLines: 2, fontSize: 3.8, position: 'bottom', style: 'clean' } }, status: 'ready', createdAt: '2026-11-18T00:00:00.000Z', updatedAt: '2026-11-18T00:00:00.000Z',
};
