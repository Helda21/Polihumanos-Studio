import type { RecordingAspect, RecordingCameraFit, RecordingCameraShape, RecordingScenePreset } from '../types/project';

export interface RecordingLayer {
  id: string;
  kind: 'screen' | 'camera' | 'poli' | 'title' | 'background';
  name: string;
  visible: boolean;
  locked: boolean;
  x: number;
  y: number;
  scale: number;
  rotation: number;
  opacity: number;
  cameraShape?: RecordingCameraShape;
  fit?: RecordingCameraFit;
  zoom?: number;
  cropX?: number;
  cropY?: number;
  fullFrame?: boolean;
  text?: string;
}

export interface RecordingPresetState {
  layers: RecordingLayer[];
  background: string;
  aspect: RecordingAspect;
  screenEnabled: boolean;
  cameraEnabled: boolean;
  microphoneEnabled: boolean;
  systemAudio: boolean;
  selectedLayerId: string;
}

export const RECORDING_TEMPLATES: Array<Omit<RecordingScenePreset, 'id' | 'createdAt' | 'updatedAt'>> = [
  { name: 'Pantalla completa', template: 'full-screen', description: 'Pantalla autorizada como composición principal.', cameraShape: 'rounded', cameraX: 83, cameraY: 78, cameraScale: .22, showPoli: false, showTitle: false, background: '#07111f', aspect: 'horizontal', cameraFit: 'cover', screenVisible: true, cameraVisible: true },
  { name: 'Tutorial profesional', template: 'tutorial', description: 'Pantalla con cámara PiP y título de capítulo.', cameraShape: 'rounded', cameraX: 82, cameraY: 78, cameraScale: .23, showPoli: false, showTitle: true, title: 'Tutorial local', background: '#07111f', aspect: 'horizontal', cameraFit: 'cover', screenVisible: true, cameraVisible: true },
  { name: 'Monólogo vertical', template: 'monologue-vertical', description: 'Cámara protagonista para formato vertical.', cameraShape: 'rectangle', cameraX: 50, cameraY: 50, cameraScale: 1, showPoli: false, showTitle: true, title: 'En primera persona', background: '#101827', aspect: 'vertical', cameraFit: 'cover', cameraZoom: 1, cameraCropX: 0, cameraCropY: 0, cameraFullFrame: true, screenVisible: false, cameraVisible: true },
  { name: 'Presentación tech', template: 'tech-presentation', description: 'Pantalla, cámara y acento visual tecnológico.', cameraShape: 'circle', cameraX: 86, cameraY: 16, cameraScale: .2, showPoli: true, showTitle: true, title: 'Polihumanos Studio', background: '#06111b', aspect: 'horizontal', cameraFit: 'cover', screenVisible: true, cameraVisible: true },
  { name: 'Poli acompaña', template: 'poli-acompania', description: 'Pantalla con el pequeño guardián del conocimiento.', cameraShape: 'circle', cameraX: 82, cameraY: 80, cameraScale: .2, showPoli: true, showTitle: true, title: 'POLI 2.0', background: '#081523', aspect: 'horizontal', cameraFit: 'cover', screenVisible: true, cameraVisible: true },
  { name: 'Vídeo educativo', template: 'educational', description: 'Marco claro para lecciones y explicaciones.', cameraShape: 'square', cameraX: 83, cameraY: 78, cameraScale: .22, showPoli: true, showTitle: true, title: 'Aprender juntos', background: '#10251f', aspect: 'horizontal', cameraFit: 'cover', screenVisible: true, cameraVisible: true },
  { name: 'Documental', template: 'documentary', description: 'Cámara discreta y título editorial.', cameraShape: 'rectangle', cameraX: 82, cameraY: 80, cameraScale: .2, showPoli: false, showTitle: true, title: 'Registro de campo', background: '#171717', aspect: 'horizontal', cameraFit: 'cover', screenVisible: true, cameraVisible: true },
];

export const recordingLayersFromPreset = (preset: RecordingScenePreset): RecordingLayer[] => [
  { id: 'background', kind: 'background', name: 'Fondo', visible: true, locked: true, x: 50, y: 50, scale: 1, rotation: 0, opacity: 1 },
  { id: 'screen', kind: 'screen', name: 'Pantalla compartida', visible: preset.screenVisible ?? true, locked: false, x: 50, y: 50, scale: 1, rotation: 0, opacity: 1 },
  { id: 'camera', kind: 'camera', name: 'Cámara', visible: preset.cameraVisible ?? true, locked: false, x: preset.cameraX, y: preset.cameraY, scale: preset.cameraScale, rotation: 0, opacity: 1, cameraShape: preset.cameraShape, fit: preset.cameraFit ?? 'cover', zoom: preset.cameraZoom ?? 1, cropX: preset.cameraCropX ?? 0, cropY: preset.cameraCropY ?? 0, fullFrame: preset.cameraFullFrame ?? false },
  { id: 'poli', kind: 'poli', name: 'POLI 2.0', visible: preset.showPoli, locked: false, x: 11, y: 14, scale: .9, rotation: 0, opacity: 1 },
  { id: 'title', kind: 'title', name: 'Título', visible: preset.showTitle, locked: false, x: 50, y: 91, scale: 1, rotation: 0, opacity: 1, text: preset.title ?? 'POLIHUMANOS STUDIO' },
];

export const recordingPresetState = (preset: RecordingScenePreset): RecordingPresetState => {
  const screenEnabled = preset.screenVisible ?? true;
  const cameraEnabled = preset.cameraVisible ?? true;
  return {
    layers: recordingLayersFromPreset(preset),
    background: preset.background,
    aspect: preset.aspect ?? (preset.template === 'monologue-vertical' ? 'vertical' : 'horizontal'),
    screenEnabled,
    cameraEnabled,
    microphoneEnabled: preset.microphoneEnabled ?? true,
    systemAudio: preset.systemAudio ?? screenEnabled,
    selectedLayerId: 'camera',
  };
};

export const clampLayerValue = (value: number, min: number, max: number): number => Math.max(min, Math.min(max, value));

export const layerRect = (layer: Pick<RecordingLayer, 'x' | 'y' | 'scale'>, width: number, height: number, baseWidth: number, baseHeight: number) => ({
  x: (layer.x / 100) * width,
  y: (layer.y / 100) * height,
  width: baseWidth * layer.scale,
  height: baseHeight * layer.scale,
});

export const recordingCanvasSize = (quality: Pick<{ width: number; height: number }, 'width' | 'height'>, aspect: RecordingAspect = 'horizontal') => {
  if (aspect === 'vertical') return { width: quality.height, height: quality.width };
  if (aspect === 'square') return { width: quality.height, height: quality.height };
  return { width: quality.width, height: quality.height };
};

export const recordingLayerFrame = (layer: Pick<RecordingLayer, 'x' | 'y' | 'scale' | 'fullFrame'>, width: number, height: number) => {
  const frameWidth = layer.fullFrame ? width * layer.scale : Math.min(width, height) * .31 * 1.35 * layer.scale;
  const frameHeight = layer.fullFrame ? height * layer.scale : Math.min(width, height) * .31 * layer.scale;
  return {
    x: width * layer.x / 100 - frameWidth / 2,
    y: height * layer.y / 100 - frameHeight / 2,
    width: frameWidth,
    height: frameHeight,
  };
};

export const templateToPreset = (template: Omit<RecordingScenePreset, 'id' | 'createdAt' | 'updatedAt'>, id: string, now = new Date().toISOString()): RecordingScenePreset => ({ ...template, id, createdAt: now, updatedAt: now });
