import { mediaSourceEnd, mediaSourceStart, mediaSpeed, timelineFrameDuration } from './mediaTimeline';
import { projectSchema } from './projectSchema';
import type { AudioTrack, MediaAsset, Project, SceneTransition, TimelineElement } from '../types/project';

export type RenderReadinessSeverity = 'error' | 'warning';

export interface RenderReadinessIssue {
  severity: RenderReadinessSeverity;
  code: string;
  path: Array<string | number>;
  message: string;
  action: string;
}

export interface RenderReadinessResult {
  ok: boolean;
  errors: RenderReadinessIssue[];
  warnings: RenderReadinessIssue[];
  durationInFrames: number;
  expectedStreams: { video: boolean; audio: boolean };
}

export interface RenderReadinessOptions {
  rendererAvailable?: boolean;
}

const supportedSceneTransitions = new Set<SceneTransition>(['cut', 'fade', 'slide', 'wipe', 'dissolve', 'fade-black', 'fade-from-black']);
const frameEpsilon = (fps: number) => timelineFrameDuration(fps) + 0.0001;
const finitePositive = (value: number | undefined): value is number => value !== undefined && Number.isFinite(value) && value > 0;

const addIssue = (target: RenderReadinessIssue[], code: string, path: Array<string | number>, message: string, action: string, severity: RenderReadinessSeverity = 'error') => {
  target.push({ severity, code, path, message, action });
};

const mediaSourceIsRenderable = (asset: MediaAsset): boolean => typeof asset.dataUrl === 'string' && asset.dataUrl.length > 0 && !asset.dataUrl.startsWith('media://');

const validateElementRange = (element: TimelineElement, sceneDuration: number, fps: number, errors: RenderReadinessIssue[], path: Array<string | number>) => {
  const frame = frameEpsilon(fps);
  if (!Number.isFinite(element.start) || !Number.isFinite(element.end) || element.start < -frame || element.end <= element.start + 0.000001 || element.end > sceneDuration + frame) {
    addIssue(errors, 'TIMELINE_RANGE_INVALID', path, `${element.name} tiene un rango temporal fuera de la escena.`, 'Corrige start/end usando el FPS del proyecto.');
  }
};

const validateMediaElement = (element: TimelineElement, project: Project, sceneDuration: number, fps: number, errors: RenderReadinessIssue[], path: Array<string | number>) => {
  const asset = project.mediaAssets?.find((candidate) => candidate.id === element.assetId);
  if (!element.assetId || !asset) {
    addIssue(errors, 'MEDIA_ASSET_REFERENCE_MISSING', [...path, 'assetId'], `${element.name} no referencia un MediaAsset existente.`, 'Asigna un asset multimedia local antes de renderizar.');
    return;
  }
  if (asset.status !== 'ready') addIssue(errors, 'MEDIA_ASSET_NOT_READY', [...path, 'assetId'], `${asset.name} no está listo para renderizar (${asset.status}).`, 'Espera el procesamiento o importa un recurso compatible.');
  if (!mediaSourceIsRenderable(asset)) addIssue(errors, 'MEDIA_SOURCE_NOT_MATERIALIZED', [...path, 'assetId'], `${asset.name} todavía usa una referencia media:// no materializada.`, 'Incluye el archivo en el paquete de render o prepara una fuente local renderizable.');
  const sourceStart = mediaSourceStart(element, asset);
  const sourceEnd = mediaSourceEnd(element, asset);
  const speed = mediaSpeed(element);
  if (!finitePositive(speed)) addIssue(errors, 'MEDIA_SPEED_INVALID', [...path, 'speed'], `${element.name} tiene una velocidad no válida.`, 'Usa una velocidad positiva y finita.');
  if (sourceEnd <= sourceStart) addIssue(errors, 'MEDIA_SOURCE_RANGE_INVALID', [...path, 'sourceEnd'], `${element.name} tiene sourceEnd <= sourceStart.`, 'Corrige el recorte de origen.');
  if (asset.duration !== undefined && sourceEnd > asset.duration + frameEpsilon(fps)) addIssue(errors, 'MEDIA_SOURCE_OUT_OF_BOUNDS', [...path, 'sourceEnd'], `${element.name} supera la duración real de ${asset.name}.`, 'Reduce sourceEnd o vuelve a recortar el clip.');
  if (finitePositive(speed) && sourceEnd > sourceStart) {
    const available = (sourceEnd - sourceStart) / speed;
    if (element.end - element.start > available + frameEpsilon(fps)) addIssue(errors, 'MEDIA_DURATION_EXCEEDS_SOURCE', [...path, 'end'], `${element.name} dura más que el tramo de origen a su velocidad actual.`, 'Ajusta la duración, el recorte o la velocidad.');
  }
  if (asset.kind === 'audio') addIssue(errors, 'MEDIA_AUDIO_USED_AS_VISUAL', [...path, 'assetId'], `${asset.name} es audio y no puede ocupar una capa visual.`, 'Usa una pista de audio para este asset.', 'error');
  if (sceneDuration <= 0) addIssue(errors, 'SCENE_DURATION_INVALID', path, 'La escena no tiene duración positiva.', 'Corrige la duración de la escena.');
};

const validateAudioTrack = (track: AudioTrack, project: Project, errors: RenderReadinessIssue[], warnings: RenderReadinessIssue[], path: Array<string | number>) => {
  const frame = frameEpsilon(project.fps);
  if (!Number.isFinite(track.start) || !Number.isFinite(track.end) || track.start < -frame || track.end <= track.start + 0.000001 || track.end > project.duration + frame) {
    addIssue(errors, 'AUDIO_TRACK_RANGE_INVALID', path, `${track.name} tiene un rango fuera de la duración del proyecto.`, 'Ajusta start/end de la pista de audio.');
  }
  const asset = track.assetId ? project.audioAssets.find((candidate) => candidate.id === track.assetId) : undefined;
  const source = track.source ?? asset?.dataUrl;
  if (track.assetId && !asset) addIssue(errors, 'AUDIO_ASSET_REFERENCE_MISSING', [...path, 'assetId'], `${track.name} referencia un AudioAsset inexistente.`, 'Asigna un AudioAsset local válido.');
  if (!source || source.length === 0 || source.startsWith('media://')) addIssue(errors, 'AUDIO_SOURCE_NOT_RENDERABLE', [...path, 'source'], `${track.name} no tiene una fuente de audio renderizable.`, 'Materializa el WAV o asigna una fuente local.');
  if (asset?.silent) addIssue(errors, 'AUDIO_ASSET_SILENT', [...path, 'assetId'], `${asset.name} está marcado como silencioso.`, 'Usa un WAV real y no silencioso.');
  if (asset && asset.duration !== undefined && track.end - track.start > asset.duration / (track.speed ?? 1) + frame) addIssue(warnings, 'AUDIO_TRACK_LONGER_THAN_SOURCE', path, `${track.name} puede terminar después del audio real.`, 'Revisa la sincronización antes de publicar.', 'warning');
};

const validateProjectTimeline = (project: Project, errors: RenderReadinessIssue[], warnings: RenderReadinessIssue[]) => {
  const frame = frameEpsilon(project.fps);
  if (!Number.isFinite(project.duration) || project.duration <= 0) addIssue(errors, 'PROJECT_DURATION_INVALID', ['duration'], 'El proyecto no tiene una duración positiva.', 'Corrige la duración del proyecto.');
  if (!Number.isFinite(project.fps) || project.fps <= 0) addIssue(errors, 'PROJECT_FPS_INVALID', ['fps'], 'El proyecto no tiene un FPS positivo.', 'Configura un FPS válido.');
  if (!Number.isInteger(project.resolution.width) || !Number.isInteger(project.resolution.height) || project.resolution.width <= 0 || project.resolution.height <= 0) addIssue(errors, 'PROJECT_RESOLUTION_INVALID', ['resolution'], 'La resolución del proyecto no es válida.', 'Configura ancho y alto enteros positivos.');
  let sceneOffset = 0;
  project.scenes.forEach((scene, sceneIndex) => {
    const scenePath: Array<string | number> = ['scenes', sceneIndex];
    if (!finitePositive(scene.duration)) addIssue(errors, 'SCENE_DURATION_INVALID', [...scenePath, 'duration'], `${scene.title} no tiene duración positiva.`, 'Corrige la duración de la escena.');
    if (!supportedSceneTransitions.has(scene.transition)) addIssue(errors, 'SCENE_TRANSITION_UNSUPPORTED', [...scenePath, 'transition'], `${scene.title} usa una transición no soportada.`, 'Usa una transición existente en SceneTransition.');
    scene.elements.forEach((element, elementIndex) => {
      const elementPath = [...scenePath, 'elements', elementIndex];
      validateElementRange(element, scene.duration, project.fps, errors, elementPath);
      if (element.kind === 'media') validateMediaElement(element, project, scene.duration, project.fps, errors, elementPath);
      if (element.kind === 'object' && element.assetId && !project.assets.some((asset) => asset.id === element.assetId) && !project.objects.some((asset) => asset.id === element.assetId)) addIssue(errors, 'OBJECT_ASSET_REFERENCE_MISSING', [...elementPath, 'assetId'], `${element.name} no referencia una imagen u objeto existente.`, 'Asigna un asset local válido.');
      if (element.transitionIn) {
        if (element.transitionIn.type !== 'cut' && element.transitionIn.type !== 'dissolve') addIssue(errors, 'MEDIA_TRANSITION_UNSUPPORTED', [...elementPath, 'transitionIn'], `${element.name} usa una transición multimedia no soportada.`, 'Usa cut o dissolve.');
        if (!finitePositive(element.transitionIn.duration)) addIssue(errors, 'MEDIA_TRANSITION_DURATION_INVALID', [...elementPath, 'transitionIn', 'duration'], `${element.name} tiene una duración de transición no válida.`, 'Usa una duración positiva.');
      }
    });
    scene.subtitles.forEach((cue, cueIndex) => {
      if (!Number.isFinite(cue.start) || !Number.isFinite(cue.end) || cue.start < -frame || cue.end <= cue.start || cue.end > scene.duration + frame) addIssue(errors, 'SCENE_SUBTITLE_RANGE_INVALID', [...scenePath, 'subtitles', cueIndex], `El subtítulo ${cue.id} está fuera de los límites de ${scene.title}.`, 'Ajusta el cue al tiempo local de la escena.');
    });
    sceneOffset += scene.duration;
  });
  if (Math.abs(sceneOffset - project.duration) > frame) addIssue(errors, 'PROJECT_SCENE_DURATION_MISMATCH', ['duration'], `Las escenas suman ${sceneOffset.toFixed(3)} s, pero el proyecto declara ${project.duration.toFixed(3)} s.`, 'Sincroniza project.duration con la suma de escenas.');
  project.subtitles.forEach((cue, cueIndex) => {
    if (!Number.isFinite(cue.start) || !Number.isFinite(cue.end) || cue.start < -frame || cue.end <= cue.start || cue.end > project.duration + frame) addIssue(errors, 'PROJECT_SUBTITLE_RANGE_INVALID', ['subtitles', cueIndex], `El subtítulo ${cue.id} está fuera del proyecto.`, 'Ajusta el cue a la duración total.');
  });
  project.audioTracks.forEach((track, trackIndex) => validateAudioTrack(track, project, errors, warnings, ['audioTracks', trackIndex]));
  if (project.exportConfig.includeAudio !== false && project.audioTracks.length === 0) addIssue(warnings, 'AUDIO_TRACKS_EMPTY', ['audioTracks'], 'El proyecto se exportará sin pistas de audio.', 'Añade un WAV si el resultado necesita narración o música.', 'warning');
};

export const validateProjectRenderReadiness = (project: Project, options: RenderReadinessOptions = {}): RenderReadinessResult => {
  const errors: RenderReadinessIssue[] = [];
  const warnings: RenderReadinessIssue[] = [];
  const parsed = projectSchema.safeParse(project);
  if (!parsed.success) addIssue(errors, 'PROJECT_SCHEMA_INVALID', ['project'], 'El proyecto no cumple el esquema persistente de Polihumanos Studio.', 'Corrige o migra el proyecto antes de renderizar.');
  if (options.rendererAvailable === false) addIssue(errors, 'REMOTION_DEPENDENCY_UNAVAILABLE', ['renderer'], 'El ejecutable local de Remotion no está disponible.', 'Reinstala las dependencias existentes o ejecuta el render en el entorno del proyecto.');
  validateProjectTimeline(project, errors, warnings);
  return { ok: errors.length === 0, errors, warnings, durationInFrames: Math.ceil(Math.max(0, project.duration) * Math.max(1, project.fps)), expectedStreams: { video: true, audio: project.exportConfig.includeAudio !== false && project.audioTracks.length > 0 } };
};
