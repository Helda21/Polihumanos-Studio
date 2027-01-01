import { article23 } from './constitution';
import { characterLibrary, objectLibrary, voiceProfileLibrary } from './library';
import type { Project, Scene, TimelineElement } from '../types/project';

const element = (partial: Partial<TimelineElement> & Pick<TimelineElement, 'kind' | 'name' | 'x' | 'y'>): TimelineElement => {
  const { id, opacity = 1, rotation = 0, scale = 1, layer = 1, start = 0, end = 8 } = partial;
  const instanceId = partial.instanceId ?? id ?? crypto.randomUUID();
  return { ...partial, id: id ?? instanceId, instanceId, opacity, rotation, scale, layer, start, end } as TimelineElement;
};
const scenes: Scene[] = [
  {
    id: 'scene-1', number: 1, title: 'El gancho', setting: 'office', duration: 6, camera: 'close', cameraConfig: { zoom: 1.12, x: 0, y: 3, motion: 'push', intensity: .7 }, transition: 'fade',
    narration: 'Una pregunta cotidiana abre la conversación sobre el derecho de petición.',
    elements: [
      element({ id: 's1-citizen', kind: 'character', assetId: 'citizen', name: 'Ciudadano', x: 50, y: 125, scale: 1.34, layer: 3, end: 6, expression: 'frustrated', motion: 'think', anchor: { enabled: true, selfAnchor: 'floor', parentAnchor: 'floor', offsetY: 0, snap: true } }),
      element({ id: 's1-clock', kind: 'object', assetId: 'clock', name: 'Reloj', x: 17, y: 45, scale: .62, layer: 3, end: 6 }),
      element({ id: 's1-question', kind: 'text', name: 'Pregunta ciudadana', x: 50, y: 22, scale: 1, layer: 5, end: 6, text: '¿Hace cuánto estás\nesperando una respuesta?', color: '#f8fafc', fontSize: 5.4, align: 'center', contentType: 'question' }),
    ],
    subtitles: [],
  },
  {
    id: 'scene-2', number: 2, title: 'La solicitud', setting: 'office', duration: 10, camera: 'medium', cameraConfig: { zoom: 1.02, x: 0, y: 0, motion: 'none', intensity: 0 }, transition: 'slide',
    narration: 'El ciudadano llega a una entidad pública con una solicitud en la mano.',
    elements: [
      element({ id: 's2-citizen', kind: 'character', assetId: 'citizen', name: 'Ciudadano', x: 31, y: 121, scale: 1.27, layer: 3, end: 10, expression: 'concerned', motion: 'walk', anchor: { enabled: true, selfAnchor: 'floor', parentAnchor: 'floor', offsetY: 0, snap: true } }),
      element({ id: 's2-politician', kind: 'character', assetId: 'politician', name: 'Funcionario', x: 72, y: 121, scale: 1.22, layer: 3, end: 10, expression: 'neutral', motion: 'breathe', anchor: { enabled: true, selfAnchor: 'floor', parentAnchor: 'floor', offsetY: 0, snap: true } }),
      element({ id: 's2-desk', kind: 'object', assetId: 'desk', name: 'Mostrador', x: 52, y: 120, scale: 1.06, layer: 4, end: 10, anchor: { enabled: true, selfAnchor: 'desk', parentAnchor: 'desk', offsetY: 0, snap: true } }),
      element({ id: 's2-paper', kind: 'object', assetId: 'papers', name: 'Solicitud', x: 41, y: 106, scale: .38, layer: 5, end: 10, anchor: { enabled: true, parentId: 's2-citizen', parentAnchor: 'hand', selfAnchor: 'document', offsetX: 0, offsetY: 0, snap: true } }),
      element({ id: 's2-dialogue-citizen', kind: 'text', name: 'Diálogo ciudadano', x: 29, y: 25, scale: 1, layer: 5, end: 4.8, text: 'Buenos días. Hace un mes\nsolicité información y todavía\nno me responden.', color: '#eff7f4', fontSize: 3.7, align: 'center', contentType: 'dialogue' }),
      element({ id: 's2-dialogue-official', kind: 'text', name: 'Diálogo funcionario', x: 70, y: 36, scale: 1, layer: 5, start: 4.8, end: 10, text: 'Señor, tiene que\nseguir esperando.', color: '#eab308', fontSize: 4.2, align: 'center', contentType: 'dialogue' }),
    ],
    subtitles: [
      { id: 'sub-2a', start: .6, end: 4.5, text: 'Buenos días. Hace un mes solicité información y todavía no me responden.' },
      { id: 'sub-2b', start: 5.1, end: 7.3, text: 'Señor, tiene que seguir esperando.' },
    ],
  },
  {
    id: 'scene-3', number: 3, title: 'La espera', setting: 'office', duration: 8, camera: 'close', cameraConfig: { zoom: 1.08, x: 0, y: 1, motion: 'push', intensity: .45 }, transition: 'cut',
    narration: 'La espera se acumula mientras el calendario, el reloj y los documentos siguen avanzando.',
    elements: [
      element({ id: 's3-citizen', kind: 'character', assetId: 'citizen', name: 'Ciudadano', x: 50, y: 126, scale: 1.42, layer: 3, end: 8, expression: 'frustrated', motion: 'think', anchor: { enabled: true, selfAnchor: 'floor', parentAnchor: 'floor', snap: true } }),
      element({ id: 's3-clock', kind: 'object', assetId: 'clock', name: 'Reloj', x: 17, y: 46, scale: .66, layer: 3, end: 8 }),
      element({ id: 's3-calendar', kind: 'object', assetId: 'calendar', name: 'Calendario', x: 82, y: 48, scale: .56, layer: 3, end: 8 }),
      element({ id: 's3-papers', kind: 'object', assetId: 'papers', name: 'Documentos acumulados', x: 50, y: 136, scale: .35, layer: 4, end: 8 }),
      element({ id: 's3-question', kind: 'text', name: 'Pregunta narrativa', x: 50, y: 21, scale: 1, layer: 5, end: 8, text: 'Recibir una respuesta pronta\nno es un favor. Es un derecho.', color: '#f8fafc', fontSize: 4.5, align: 'center', contentType: 'education' }),
    ],
    subtitles: [{ id: 'sub-3a', start: .8, end: 6.6, text: 'Recibir una pronta respuesta de las autoridades no es un favor. Es un derecho.' }],
  },
  {
    id: 'scene-4', number: 4, title: 'El artículo constitucional', setting: 'tribunal', duration: 13, camera: 'wide', cameraConfig: { zoom: 1, x: 0, y: 0, motion: 'none', intensity: 0 }, transition: 'wipe',
    narration: 'El artículo 23 reconoce el derecho a presentar peticiones respetuosas y obtener pronta resolución.',
    elements: [
      element({ id: 's4-constitution', kind: 'object', assetId: 'constitution', name: 'Artículo 23 · texto literal', x: 50, y: 88, scale: 1.04, layer: 3, end: 13, contentType: 'literal' }),
      element({ id: 's4-poli', kind: 'character', assetId: 'poli', name: 'Poli', x: 86, y: 126, scale: .72, layer: 4, end: 13, expression: 'happy', motion: 'wave', anchor: { enabled: true, selfAnchor: 'floor', parentAnchor: 'floor', snap: true } }),
      element({ id: 's4-title', kind: 'text', name: 'Artículo 23', x: 50, y: 17, scale: 1, layer: 5, end: 13, text: 'ARTÍCULO 23\nDERECHO DE PETICIÓN', color: '#eab308', fontSize: 5.3, align: 'center', contentType: 'title' }),
      element({ id: 's4-source', kind: 'text', name: 'Fuente oficial', x: 50, y: 119, scale: 1, layer: 5, end: 13, text: 'FRAGMENTO LITERAL · FUNCIÓN PÚBLICA · CONSULTA 17 NOV 2026', color: '#cbd5e1', fontSize: 2.1, align: 'center', contentType: 'source' }),
    ],
    subtitles: [{ id: 'sub-4a', start: 1, end: 11.7, text: article23.literalText }],
  },
  {
    id: 'scene-5', number: 5, title: 'En colombiano', setting: 'university', duration: 8, camera: 'medium', cameraConfig: { zoom: 1.04, x: 0, y: 0, motion: 'none', intensity: 0 }, transition: 'fade',
    narration: article23.citizenExplanation,
    elements: [
      element({ id: 's5-citizen', kind: 'character', assetId: 'citizen', name: 'Ciudadano', x: 39, y: 125, scale: 1.2, layer: 3, end: 8, expression: 'happy', motion: 'point', anchor: { enabled: true, selfAnchor: 'floor', parentAnchor: 'floor', snap: true } }),
      element({ id: 's5-student', kind: 'character', assetId: 'student', name: 'Estudiante', x: 74, y: 125, scale: 1.12, layer: 3, end: 8, expression: 'curious', motion: 'read', anchor: { enabled: true, selfAnchor: 'floor', parentAnchor: 'floor', snap: true } }),
      element({ id: 's5-label', kind: 'text', name: 'Etiqueta explicativa', x: 50, y: 17, scale: 1, layer: 5, end: 8, text: 'EXPLICACIÓN CIUDADANA', color: '#10b981', fontSize: 3, align: 'center', contentType: 'education' }),
      element({ id: 's5-copy', kind: 'text', name: 'Explicación', x: 50, y: 29, scale: 1, layer: 5, end: 8, text: 'Puedes pedir una respuesta\noportuna y de fondo.\nNo significa que siempre te den la razón.', color: '#f8fafc', fontSize: 4.1, align: 'center', contentType: 'education' }),
    ],
    subtitles: [{ id: 'sub-5a', start: .8, end: 7.2, text: article23.citizenExplanation }],
  },
  {
    id: 'scene-6', number: 6, title: 'La reflexión', setting: 'street', duration: 6, camera: 'medium', cameraConfig: { zoom: 1.08, x: 0, y: 0, motion: 'push', intensity: .55 }, transition: 'fade',
    narration: 'Conocer tus derechos no te hace problemático. Te hace ciudadano.',
    elements: [
      element({ id: 's6-citizen', kind: 'character', assetId: 'citizen', name: 'Ciudadano', x: 50, y: 126, scale: 1.38, layer: 3, end: 6, expression: 'happy', motion: 'celebrate', anchor: { enabled: true, selfAnchor: 'floor', parentAnchor: 'floor', snap: true } }),
      element({ id: 's6-papers', kind: 'object', assetId: 'papers', name: 'Documento', x: 57, y: 107, scale: .35, layer: 4, end: 6, anchor: { enabled: true, parentId: 's6-citizen', parentAnchor: 'hand', selfAnchor: 'document', snap: true } }),
      element({ id: 's6-copy', kind: 'text', name: 'Reflexión', x: 50, y: 19, scale: 1, layer: 5, end: 6, text: 'Conocer tus derechos\nno te hace problemático.\nTe hace ciudadano.', color: '#10b981', fontSize: 4.9, align: 'center', contentType: 'education' }),
    ],
    subtitles: [{ id: 'sub-6a', start: .6, end: 5.2, text: 'Conocer tus derechos no te hace problemático. Te hace ciudadano.' }],
  },
  {
    id: 'scene-7', number: 7, title: 'Cierre', setting: 'park', duration: 5, camera: 'wide', cameraConfig: { zoom: 1, x: 0, y: 0, motion: 'none', intensity: 0 }, transition: 'fade',
    narration: 'Conocimiento. Conciencia. Humanidad. Somos Polihumanos.',
    elements: [
      element({ id: 's7-poli', kind: 'character', assetId: 'poli', name: 'Poli', x: 50, y: 126, scale: 1.08, layer: 3, end: 5, expression: 'happy', motion: 'wave', anchor: { enabled: true, selfAnchor: 'floor', parentAnchor: 'floor', snap: true } }),
      element({ id: 's7-title', kind: 'text', name: 'Manifiesto', x: 50, y: 19, scale: 1, layer: 5, end: 5, text: 'CONOCIMIENTO.\nCONCIENCIA.\nHUMANIDAD.', color: '#f8fafc', fontSize: 5.2, align: 'center', contentType: 'title' }),
      element({ id: 's7-brand', kind: 'text', name: 'Marca', x: 50, y: 145, scale: 1, layer: 5, end: 5, text: 'SOMOS POLIHUMANOS', color: '#10b981', fontSize: 3.8, align: 'center', contentType: 'credit' }),
    ],
    subtitles: [{ id: 'sub-7a', start: .8, end: 4.4, text: 'Conocimiento. Conciencia. Humanidad. Somos Polihumanos.' }],
  },
];

export const demoProject: Project = {
  schemaVersion: '0.3.3', id: 'project-constitution-001', name: 'El derecho de petición', series: 'Si la Constitución se viviera', episode: 'Episodio 001',
  description: 'Una mirada ciudadana al derecho de petición, con texto constitucional literal verificado y explicación en lenguaje claro.', format: 'vertical', resolution: { width: 1080, height: 1920 }, fps: 30,
  duration: scenes.reduce((sum, scene) => sum + scene.duration, 0), scenes, characters: characterLibrary, objects: objectLibrary, assets: [],
  subtitles: scenes.flatMap((scene) => scene.subtitles), audioTracks: [], audioAssets: [], voiceProfiles: voiceProfileLibrary, audioMix: { masterVolume: 1, normalize: true, ducking: true, duckingAmount: .35, maxPeak: .98 }, constitutionArticleIds: [article23.id],
  exportConfig: { format: 'mp4', includeSubtitles: true, includeAudio: true, quality: 'standard', subtitleConfig: { showInPreview: true, burnIn: true, exportSidecar: true, maxLines: 2, fontSize: 3.8, position: 'bottom', style: 'dark-box' } },
  status: 'editing', createdAt: '2026-11-17T09:00:00.000Z', updatedAt: '2026-11-17T09:00:00.000Z',
};
