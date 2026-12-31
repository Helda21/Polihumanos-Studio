import { create } from 'zustand';
import { demoProject } from '../data/demoProject';
import { characterLibrary, objectLibrary, voiceProfileLibrary } from '../data/library';
import { makeId } from '../lib/id';
import { removeKeyframe, upsertKeyframe } from '../lib/keyframes';
import { moveTimelineElement as moveMediaTimelineElement, normalizeMediaElement, splitMediaElement, timelineFrameDuration, trimTimelineElement as trimMediaTimelineElement } from '../lib/mediaTimeline';
import { findPreviousMediaClip, mediaTransitionDuration } from '../lib/mediaTransitions';
import { hydrateProjectsMedia } from '../lib/mediaStorage';
import { queuePersistStudioState, readStoredStudioState } from '../lib/projectPersistence';
import type { AudioAsset, AudioTrack, ImportedAsset, Keyframe, KeyframeProperty, MediaAsset, MediaClipTransition, Project, Scene, StudioView, SubtitleCue, ThemeMode, TimelineElement, VoiceProfile } from '../types/project';

interface HistorySnapshot {
  projects: Project[];
  currentProjectId: string;
  selectedSceneId: string;
  selectedElementId: string | null;
  selectedElementIds: string[];
  selectedLibraryAssetKey: string | null;
  currentTime: number;
}

interface HistoryEntry {
  snapshot: HistorySnapshot;
  label: string;
}

interface StudioState {
  projects: Project[];
  currentProjectId: string;
  currentView: StudioView;
  selectedSceneId: string;
  selectedElementId: string | null;
  selectedElementIds: string[];
  selectedLibraryAssetKey: string | null;
  currentTime: number;
  isPlaying: boolean;
  theme: ThemeMode;
  notice: string | null;
  historyPast: HistoryEntry[];
  historyFuture: HistoryEntry[];
  historyTransaction: { snapshot: HistorySnapshot; label: string } | null;
  setView: (view: StudioView) => void;
  setCurrentProject: (id: string) => void;
  setSelectedScene: (id: string) => void;
  setSelectedElement: (id: string | null) => void;
  setSelectedElements: (ids: string[]) => void;
  setSelectedLibraryAsset: (key: string | null) => void;
  toggleSelectedElement: (id: string) => void;
  setCurrentTime: (value: number) => void;
  togglePlayback: () => void;
  setTheme: (theme: ThemeMode) => void;
  updateProject: (patch: Partial<Project>) => void;
  updateScene: (sceneId: string, patch: Partial<Scene>) => void;
  updateElement: (sceneId: string, elementId: string, patch: Partial<TimelineElement>) => void;
  addElement: (sceneId: string, element: TimelineElement) => void;
  addMediaLayer: (sceneId: string, assetId: string, role?: TimelineElement['mediaRole'], start?: number) => string | null;
  removeElement: (sceneId: string, elementId: string) => void;
  duplicateElement: (sceneId: string, elementId: string) => string | null;
  reorderElement: (sceneId: string, elementId: string, targetIndex: number) => void;
  groupElements: (sceneId: string, elementIds: string[], groupId?: string) => void;
  ungroupElements: (sceneId: string, elementIds: string[]) => void;
  moveTimelineElement: (sceneId: string, elementId: string, requestedStart: number, fps?: number) => void;
  trimTimelineElement: (sceneId: string, elementId: string, edge: 'start' | 'end', requestedTime: number, fps?: number) => void;
  setMediaTransition: (sceneId: string, incomingElementId: string, transition?: MediaClipTransition) => void;
  splitElement: (sceneId: string, elementId: string, localTime: number, fps?: number) => string | null;
  reorderScene: (sceneId: string, targetIndex: number) => void;
  addKeyframe: (sceneId: string, elementId: string, property: KeyframeProperty, time: number, easing?: Keyframe['easing']) => void;
  removeKeyframe: (sceneId: string, elementId: string, property: KeyframeProperty, time: number) => void;
  addCameraKeyframe: (sceneId: string, property: 'zoom' | 'x' | 'y', time: number, easing?: Keyframe['easing']) => void;
  removeCameraKeyframe: (sceneId: string, property: 'zoom' | 'x' | 'y', time: number) => void;
  addAsset: (asset: ImportedAsset) => void;
  updateAsset: (assetId: string, patch: Partial<ImportedAsset>) => void;
  duplicateAsset: (assetId: string) => string | null;
  toggleAssetFavorite: (assetId: string) => void;
  removeAsset: (assetId: string) => void;
  addMediaAsset: (asset: MediaAsset) => void;
  updateMediaAsset: (assetId: string, patch: Partial<MediaAsset>) => void;
  duplicateMediaAsset: (assetId: string) => string | null;
  toggleMediaAssetFavorite: (assetId: string) => void;
  removeMediaAsset: (assetId: string) => void;
  addAudioAsset: (asset: AudioAsset) => void;
  removeAudioAsset: (assetId: string) => void;
  updateAudioAsset: (assetId: string, patch: Partial<AudioAsset>) => void;
  duplicateAudioAsset: (assetId: string) => string | null;
  toggleAudioAssetFavorite: (assetId: string) => void;
  addAudioTrack: (track: AudioTrack) => void;
  removeAudioTrack: (trackId: string) => void;
  updateAudioTrack: (trackId: string, patch: Partial<AudioTrack>) => void;
  reorderAudioTrack: (trackId: string, targetIndex: number) => void;
  duplicateAudioTrack: (trackId: string) => string | null;
  splitAudioTrack: (trackId: string, at: number) => string | null;
  toggleVoiceFavorite: (voiceId: string) => void;
  updateVoiceProfile: (profileId: string, patch: Partial<VoiceProfile>) => void;
  updateSubtitles: (subtitles: SubtitleCue[]) => void;
  addSubtitle: (cue: SubtitleCue) => void;
  updateSubtitle: (cueId: string, patch: Partial<SubtitleCue>) => void;
  removeSubtitle: (cueId: string) => void;
  addProject: (project?: Project) => string;
  duplicateCurrentProject: () => string;
  deleteProject: (id: string) => void;
  importProject: (project: Project) => void;
  hydrateMedia: () => Promise<void>;
  beginHistoryAction: (label: string) => void;
  endHistoryAction: () => void;
  undo: () => void;
  redo: () => void;
  clearHistory: () => void;
  showNotice: (notice: string) => void;
  clearNotice: () => void;
}

const now = () => new Date().toISOString();
const clone = <T,>(value: T): T => JSON.parse(JSON.stringify(value)) as T;

const makeBlankProject = (): Project => ({
  ...demoProject,
  schemaVersion: '0.4.0',
  id: makeId('project'),
  name: 'Nuevo proyecto sin título',
  series: 'Contenido personalizado',
  episode: 'Borrador',
  description: 'Proyecto creado desde Polihumanos Studio.',
  scenes: [{
    id: makeId('scene'), number: 1, title: 'Escena nueva', setting: 'office', duration: 8, camera: 'medium', transition: 'fade',
    narration: 'Escribe aquí la intención de esta escena.', elements: [], subtitles: [],
  }],
  duration: 8,
  characters: characterLibrary,
  objects: objectLibrary,
  assets: [],
  mediaAssets: [],
  audioAssets: [],
  voiceProfiles: voiceProfileLibrary,
  audioMix: { masterVolume: 1, normalize: true, ducking: true, duckingAmount: .35, maxPeak: .98 },
  subtitles: [],
  audioTracks: [],
  createdAt: now(), updatedAt: now(),
});

const initialState = readStoredStudioState();
const firstProject = initialState?.projects?.[0] ?? demoProject;
const persistedProjectId = initialState?.projects?.some((project) => project.id === initialState.currentProjectId) ? initialState.currentProjectId : firstProject.id;

const snapshotOf = (state: StudioState): HistorySnapshot => ({
  projects: state.projects,
  currentProjectId: state.currentProjectId,
  selectedSceneId: state.selectedSceneId,
  selectedElementId: state.selectedElementId,
  selectedElementIds: state.selectedElementIds,
  selectedLibraryAssetKey: state.selectedLibraryAssetKey,
  currentTime: state.currentTime,
});

const projectWithUpdatedTime = (project: Project, patch: Partial<Project>): Project => ({ ...project, ...patch, updatedAt: now() });
const changed = (before: unknown, after: unknown) => JSON.stringify(before) !== JSON.stringify(after);

export const useStudioStore = create<StudioState>((set, get) => {
  const applyProjects = (state: StudioState, projects: Project[], label: string, extra: Partial<StudioState> = {}): Partial<StudioState> => {
    if (!changed(state.projects, projects)) return {};
    if (state.historyTransaction) return { projects, ...extra };
    return { projects, ...extra, historyPast: [...state.historyPast, { snapshot: snapshotOf(state), label }].slice(-80), historyFuture: [] };
  };

  const updateSceneElements = (state: StudioState, sceneId: string, transform: (elements: TimelineElement[]) => TimelineElement[], label: string): Partial<StudioState> => {
    const projects = state.projects.map((project) => project.id !== state.currentProjectId ? project : projectWithUpdatedTime(project, {
      scenes: project.scenes.map((scene) => scene.id === sceneId ? { ...scene, elements: transform(scene.elements) } : scene),
    }));
    return applyProjects(state, projects, label);
  };

  return {
    projects: initialState?.projects?.length ? initialState.projects : [demoProject],
    currentProjectId: persistedProjectId,
    currentView: 'dashboard',
    selectedSceneId: firstProject.scenes[0]?.id ?? '',
    selectedElementId: null,
    selectedElementIds: [],
    selectedLibraryAssetKey: null,
    currentTime: 0,
    isPlaying: false,
    theme: initialState?.theme ?? 'dark',
    notice: null,
    historyPast: [],
    historyFuture: [],
    historyTransaction: null,
    setView: (currentView) => set({ currentView, isPlaying: false }),
    setCurrentProject: (currentProjectId) => {
      const project = get().projects.find((item) => item.id === currentProjectId);
      set({ currentProjectId, selectedSceneId: project?.scenes[0]?.id ?? '', selectedElementId: null, selectedElementIds: [], selectedLibraryAssetKey: null, currentTime: 0, isPlaying: false });
    },
    setSelectedScene: (selectedSceneId) => set({ selectedSceneId, selectedElementId: null, selectedElementIds: [], selectedLibraryAssetKey: null }),
    setSelectedElement: (selectedElementId) => set({ selectedElementId, selectedElementIds: selectedElementId ? [selectedElementId] : [], selectedLibraryAssetKey: null }),
    setSelectedElements: (ids) => set({ selectedElementIds: ids, selectedElementId: ids.at(-1) ?? null, selectedLibraryAssetKey: null }),
    setSelectedLibraryAsset: (selectedLibraryAssetKey) => set({ selectedLibraryAssetKey, selectedElementId: null, selectedElementIds: [] }),
    toggleSelectedElement: (id) => set((state) => {
      const selectedElementIds = state.selectedElementIds.includes(id) ? state.selectedElementIds.filter((item) => item !== id) : [...state.selectedElementIds, id];
      return { selectedElementIds, selectedElementId: selectedElementIds.at(-1) ?? null, selectedLibraryAssetKey: null };
    }),
    setCurrentTime: (currentTime) => set({ currentTime }),
    togglePlayback: () => set((state) => ({ isPlaying: !state.isPlaying })),
    setTheme: (theme) => set({ theme }),
    updateProject: (patch) => set((state) => {
      const projects = state.projects.map((project) => project.id === state.currentProjectId ? projectWithUpdatedTime(project, patch) : project);
      return applyProjects(state, projects, 'Actualizar proyecto');
    }),
    updateScene: (sceneId, patch) => set((state) => {
      const projects = state.projects.map((project) => {
        if (project.id !== state.currentProjectId) return project;
        const scenes = project.scenes.map((scene) => scene.id === sceneId ? { ...scene, ...patch } : scene);
        return projectWithUpdatedTime(project, { scenes, duration: scenes.reduce((sum, scene) => sum + scene.duration, 0), subtitles: scenes.flatMap((scene) => scene.subtitles) });
      });
      return applyProjects(state, projects, 'Actualizar escena');
    }),
    updateElement: (sceneId, elementId, patch) => set((state) => {
      const projects = state.projects.map((project) => project.id !== state.currentProjectId ? project : projectWithUpdatedTime(project, {
        scenes: project.scenes.map((scene) => scene.id === sceneId ? { ...scene, elements: scene.elements.map((element) => element.id === elementId ? { ...element, ...patch } : element) } : scene),
      }));
      return applyProjects(state, projects, 'Actualizar capa');
    }),
    addElement: (sceneId, element) => set((state) => updateSceneElements(state, sceneId, (elements) => [...elements, element], 'Añadir capa')),
    addMediaLayer: (sceneId, assetId, role = 'overlay', start) => {
      const state = get();
      const project = state.projects.find((item) => item.id === state.currentProjectId);
      if (!project) return null;
      const scene = project?.scenes.find((item) => item.id === sceneId);
      const asset = project?.mediaAssets?.find((item) => item.id === assetId);
      if (!scene || !asset || asset.kind === 'audio') return null;
      const sceneStart = project?.scenes.slice(0, project.scenes.findIndex((item) => item.id === sceneId)).reduce((sum, item) => sum + item.duration, 0) ?? 0;
      const requestedStart = start === undefined ? state.currentTime - sceneStart : start;
      const frame = timelineFrameDuration(project.fps);
      const localStart = Math.max(0, Math.min(Math.max(0, scene.duration - frame), requestedStart));
      const layer = normalizeMediaElement({
        id: makeId('element'), instanceId: makeId('instance'), kind: 'media', assetId, name: asset.name,
        x: 50, y: 89, width: asset.orientation === 'portrait' ? 88 : 72, height: asset.orientation === 'portrait' ? 120 : 72,
        scale: 1, rotation: 0, opacity: 1, layer: scene.elements.length + 1, start: localStart,
        end: Math.min(scene.duration, localStart + Math.max(frame, asset.duration ?? 5)), mediaRole: role,
        fit: 'contain', proxyQuality: 'auto', volume: 1, muted: false,
      }, asset, project.fps);
      set((current) => updateSceneElements(current, sceneId, (elements) => [...elements, layer], 'Añadir capa multimedia'));
      return layer.id;
    },
    removeElement: (sceneId, elementId) => set((state) => updateSceneElements(state, sceneId, (elements) => elements.filter((element) => element.id !== elementId), 'Eliminar capa')),
    duplicateElement: (sceneId, elementId) => {
      const state = get();
      const scene = state.projects.find((project) => project.id === state.currentProjectId)?.scenes.find((item) => item.id === sceneId);
      const source = scene?.elements.find((element) => element.id === elementId);
      if (!scene || !source) return null;
      const copy: TimelineElement = { ...source, id: makeId('element'), instanceId: makeId('instance'), name: `${source.name} · copia`, x: Math.min(94, source.x + 4), y: Math.min(148, source.y + 4), layer: Math.max(...scene.elements.map((element) => element.layer), 0) + 1 };
      set((current) => updateSceneElements(current, sceneId, (elements) => [...elements, copy], 'Duplicar capa'));
      return copy.id;
    },
    reorderElement: (sceneId, elementId, targetIndex) => set((state) => updateSceneElements(state, sceneId, (elements) => {
      const ordered = elements.slice().sort((a, b) => a.layer - b.layer);
      const currentIndex = ordered.findIndex((element) => element.id === elementId);
      if (currentIndex < 0) return elements;
      const [moved] = ordered.splice(currentIndex, 1);
      ordered.splice(Math.max(0, Math.min(ordered.length, targetIndex)), 0, moved);
      return ordered.map((element, index) => ({ ...element, layer: index + 1 }));
    }, 'Reordenar capas')),
    groupElements: (sceneId, elementIds, groupId = makeId('group')) => set((state) => updateSceneElements(state, sceneId, (elements) => elements.map((element) => elementIds.includes(element.id) ? { ...element, groupId } : element), 'Agrupar capas')),
    ungroupElements: (sceneId, elementIds) => set((state) => updateSceneElements(state, sceneId, (elements) => elements.map((element) => elementIds.includes(element.id) ? { ...element, groupId: undefined } : element), 'Desagrupar capas')),
    moveTimelineElement: (sceneId, elementId, requestedStart, fps = 30) => set((state) => {
      const project = state.projects.find((item) => item.id === state.currentProjectId);
      const scene = project?.scenes.find((item) => item.id === sceneId);
      const source = scene?.elements.find((element) => element.id === elementId);
      if (!project || !scene || !source || source.locked) return {};
      const moved = moveMediaTimelineElement(source, requestedStart, scene.duration, fps);
      const projects = state.projects.map((item) => item.id !== state.currentProjectId ? item : projectWithUpdatedTime(item, { scenes: item.scenes.map((currentScene) => currentScene.id === sceneId ? { ...currentScene, elements: currentScene.elements.map((element) => element.id === elementId ? moved : element) } : currentScene) }));
      return applyProjects(state, projects, 'Mover clip en timeline');
    }),
    trimTimelineElement: (sceneId, elementId, edge, requestedTime, fps = 30) => set((state) => {
      const project = state.projects.find((item) => item.id === state.currentProjectId);
      const scene = project?.scenes.find((item) => item.id === sceneId);
      const source = scene?.elements.find((element) => element.id === elementId);
      if (!project || !scene || !source || source.locked) return {};
      const asset = source.kind === 'media' ? project.mediaAssets?.find((item) => item.id === source.assetId) : undefined;
      const trimmed = trimMediaTimelineElement(source, edge, requestedTime, scene.duration, asset, fps);
      const projects = state.projects.map((item) => item.id !== state.currentProjectId ? item : projectWithUpdatedTime(item, { scenes: item.scenes.map((currentScene) => currentScene.id === sceneId ? { ...currentScene, elements: currentScene.elements.map((element) => element.id === elementId ? trimmed : element) } : currentScene) }));
      return applyProjects(state, projects, 'Recortar clip');
    }),
    setMediaTransition: (sceneId, incomingElementId, transition) => {
      const state = get();
      const project = state.projects.find((item) => item.id === state.currentProjectId);
      const scene = project?.scenes.find((item) => item.id === sceneId);
      const incoming = scene?.elements.find((element) => element.id === incomingElementId);
      if (!project || !scene || !incoming || incoming.kind !== 'media') return;
      if (transition?.type === 'dissolve') {
        const outgoing = findPreviousMediaClip(scene.elements, incoming, project.fps);
        if (!outgoing) {
          state.showNotice('Coloca este clip inmediatamente después de otro medio visual para aplicar la disolución.');
          return;
        }
        const duration = mediaTransitionDuration(transition, outgoing, incoming, project.fps);
        if (!duration) {
          state.showNotice('La disolución necesita al menos un fotograma disponible en ambos clips.');
          return;
        }
        transition = { ...transition, duration };
      }
      set((current) => updateSceneElements(current, sceneId, (elements) => elements.map((element) => element.id === incomingElementId ? { ...element, transitionIn: transition } : element), transition ? 'Aplicar disolución entre clips' : 'Quitar disolución entre clips'));
      get().showNotice(transition ? `Disolución aplicada · ${transition.duration.toFixed(2)} s` : 'Disolución eliminada.');
    },
    splitElement: (sceneId, elementId, localTime, fps = 30) => {
      const state = get();
      const project = state.projects.find((item) => item.id === state.currentProjectId);
      const scene = project?.scenes.find((item) => item.id === sceneId);
      const source = scene?.elements.find((element) => element.id === elementId);
      if (!project || !scene || !source || source.locked) return null;
      const frame = 1 / Math.max(1, fps);
      if (localTime <= source.start + frame || localTime >= source.end - frame) return null;
      const mediaAsset = source.kind === 'media' ? project.mediaAssets?.find((asset) => asset.id === source.assetId) : undefined;
      const mediaSplit = source.kind === 'media' ? splitMediaElement(source, localTime, mediaAsset, fps) : null;
      if (source.kind === 'media' && !mediaSplit) return null;
      const copy: TimelineElement = mediaSplit?.[1] ?? { ...source, id: makeId('element'), instanceId: makeId('instance'), name: source.name + ' · tramo 2', start: localTime };
      const first: TimelineElement = mediaSplit?.[0] ?? { ...source, end: localTime };
      const projects = state.projects.map((item) => item.id !== state.currentProjectId ? item : projectWithUpdatedTime(item, { scenes: item.scenes.map((currentScene) => currentScene.id !== sceneId ? currentScene : { ...currentScene, elements: currentScene.elements.flatMap((element) => element.id === elementId ? [first, copy] : [element]) }) }));
      set(applyProjects(state, projects, 'Dividir clip'));
      return copy.id;
    },
    reorderScene: (sceneId, targetIndex) => set((state) => {
      const project = state.projects.find((item) => item.id === state.currentProjectId);
      if (!project) return {};
      const scenes = project.scenes.slice();
      const currentIndex = scenes.findIndex((scene) => scene.id === sceneId);
      if (currentIndex < 0) return {};
      const [moved] = scenes.splice(currentIndex, 1);
      scenes.splice(Math.max(0, Math.min(scenes.length, targetIndex)), 0, moved);
      const normalized = scenes.map((scene, index) => ({ ...scene, number: index + 1 }));
      const projects = state.projects.map((item) => item.id === state.currentProjectId ? projectWithUpdatedTime(item, { scenes: normalized }) : item);
      return applyProjects(state, projects, 'Reordenar escenas');
    }),
    addKeyframe: (sceneId, elementId, property, time, easing = 'linear') => set((state) => {
      const scene = state.projects.find((project) => project.id === state.currentProjectId)?.scenes.find((item) => item.id === sceneId);
      const element = scene?.elements.find((item) => item.id === elementId);
      if (!element) return {};
      const value = element[property] ?? (property === 'volume' ? 1 : 0);
      const keyframes = { ...(element.keyframes ?? {}), [property]: upsertKeyframe(element.keyframes?.[property], time, value, easing) };
      const projects = state.projects.map((project) => project.id !== state.currentProjectId ? project : projectWithUpdatedTime(project, { scenes: project.scenes.map((item) => item.id === sceneId ? { ...item, elements: item.elements.map((itemElement) => itemElement.id === elementId ? { ...itemElement, keyframes } : itemElement) } : item) }));
      return applyProjects(state, projects, `Añadir keyframe ${property}`);
    }),
    removeKeyframe: (sceneId, elementId, property, time) => set((state) => {
      const projects = state.projects.map((project) => project.id !== state.currentProjectId ? project : projectWithUpdatedTime(project, { scenes: project.scenes.map((scene) => scene.id === sceneId ? { ...scene, elements: scene.elements.map((element) => element.id === elementId ? { ...element, keyframes: { ...(element.keyframes ?? {}), [property]: removeKeyframe(element.keyframes?.[property], time) } } : element) } : scene) }));
      return applyProjects(state, projects, `Eliminar keyframe ${property}`);
    }),
    addCameraKeyframe: (sceneId, property, time, easing = 'linear') => set((state) => {
      const scene = state.projects.find((project) => project.id === state.currentProjectId)?.scenes.find((item) => item.id === sceneId);
      const camera = scene?.cameraConfig ?? { zoom: 1, x: 0, y: 0, motion: 'none' as const, intensity: 0 };
      const keyframes = { ...(camera.keyframes ?? {}), [property]: upsertKeyframe(camera.keyframes?.[property], time, camera[property], easing) };
      const projects = state.projects.map((project) => project.id !== state.currentProjectId ? project : projectWithUpdatedTime(project, { scenes: project.scenes.map((item) => item.id === sceneId ? { ...item, cameraConfig: { ...camera, keyframes } } : item) }));
      return applyProjects(state, projects, `Añadir keyframe cámara ${property}`);
    }),
    removeCameraKeyframe: (sceneId, property, time) => set((state) => {
      const projects = state.projects.map((project) => project.id !== state.currentProjectId ? project : projectWithUpdatedTime(project, { scenes: project.scenes.map((scene) => scene.id === sceneId ? { ...scene, cameraConfig: scene.cameraConfig ? { ...scene.cameraConfig, keyframes: { ...(scene.cameraConfig.keyframes ?? {}), [property]: removeKeyframe(scene.cameraConfig.keyframes?.[property], time) } } : scene.cameraConfig } : scene) }));
      return applyProjects(state, projects, `Eliminar keyframe cámara ${property}`);
    }),
    addAsset: (asset) => set((state) => {
      const projects = state.projects.map((project) => project.id === state.currentProjectId ? projectWithUpdatedTime(project, { assets: [...project.assets, asset] }) : project);
      return applyProjects(state, projects, 'Importar recurso');
    }),
    updateAsset: (assetId, patch) => set((state) => {
      const projects = state.projects.map((project) => project.id === state.currentProjectId ? projectWithUpdatedTime(project, { assets: project.assets.map((asset) => asset.id === assetId ? { ...asset, ...patch } : asset) }) : project);
      return applyProjects(state, projects, 'Actualizar recurso');
    }),
    duplicateAsset: (assetId) => {
      const state = get();
      const project = state.projects.find((item) => item.id === state.currentProjectId);
      const source = project?.assets.find((asset) => asset.id === assetId);
      if (!project || !source) return null;
      const copy: ImportedAsset = { ...clone(source), id: makeId('asset'), name: `${source.name} · copia`, favorite: false };
      set((current) => ({ ...applyProjects(current, current.projects.map((item) => item.id === current.currentProjectId ? projectWithUpdatedTime(item, { assets: [...item.assets, copy] }) : item), 'Duplicar recurso'), notice: 'Recurso duplicado lógicamente; comparte el archivo local.' }));
      return copy.id;
    },
    toggleAssetFavorite: (assetId) => set((state) => {
      const projects = state.projects.map((project) => project.id === state.currentProjectId ? projectWithUpdatedTime(project, { assets: project.assets.map((asset) => asset.id === assetId ? { ...asset, favorite: !asset.favorite } : asset) }) : project);
      return applyProjects(state, projects, 'Marcar recurso favorito');
    }),
    removeAsset: (assetId) => set((state) => {
      const projects = state.projects.map((project) => project.id === state.currentProjectId ? projectWithUpdatedTime(project, { assets: project.assets.filter((asset) => asset.id !== assetId) }) : project);
      return applyProjects(state, projects, 'Eliminar recurso');
    }),
    addMediaAsset: (asset) => set((state) => {
      const projects = state.projects.map((project) => project.id === state.currentProjectId ? projectWithUpdatedTime(project, { mediaAssets: [...(project.mediaAssets ?? []), asset] }) : project);
      return applyProjects(state, projects, 'Importar multimedia');
    }),
    updateMediaAsset: (assetId, patch) => set((state) => {
      const projects = state.projects.map((project) => project.id === state.currentProjectId ? projectWithUpdatedTime(project, { mediaAssets: (project.mediaAssets ?? []).map((asset) => asset.id === assetId ? { ...asset, ...patch } : asset) }) : project);
      return applyProjects(state, projects, 'Actualizar multimedia');
    }),
    duplicateMediaAsset: (assetId) => {
      const state = get();
      const project = state.projects.find((item) => item.id === state.currentProjectId);
      const source = project?.mediaAssets?.find((asset) => asset.id === assetId);
      if (!project || !source) return null;
      const copy: MediaAsset = { ...clone(source), id: makeId('media'), name: `${source.name} · copia`, favorite: false };
      set((current) => ({ ...applyProjects(current, current.projects.map((item) => item.id === current.currentProjectId ? projectWithUpdatedTime(item, { mediaAssets: [...(item.mediaAssets ?? []), copy] }) : item), 'Duplicar multimedia'), notice: 'Multimedia duplicada lógicamente; comparte el archivo local.' }));
      return copy.id;
    },
    toggleMediaAssetFavorite: (assetId) => set((state) => {
      const projects = state.projects.map((project) => project.id === state.currentProjectId ? projectWithUpdatedTime(project, { mediaAssets: (project.mediaAssets ?? []).map((asset) => asset.id === assetId ? { ...asset, favorite: !asset.favorite } : asset) }) : project);
      return applyProjects(state, projects, 'Marcar multimedia favorita');
    }),
    removeMediaAsset: (assetId) => set((state) => {
      const projects = state.projects.map((project) => project.id === state.currentProjectId ? projectWithUpdatedTime(project, { mediaAssets: (project.mediaAssets ?? []).filter((asset) => asset.id !== assetId) }) : project);
      return applyProjects(state, projects, 'Eliminar multimedia');
    }),
    addAudioAsset: (asset) => set((state) => {
      const projects = state.projects.map((project) => project.id === state.currentProjectId ? projectWithUpdatedTime(project, { audioAssets: [...project.audioAssets, asset] }) : project);
      return applyProjects(state, projects, 'Importar audio');
    }),
    removeAudioAsset: (assetId) => set((state) => {
      const projects = state.projects.map((project) => project.id === state.currentProjectId ? projectWithUpdatedTime(project, {
        audioAssets: project.audioAssets.filter((asset) => asset.id !== assetId),
        audioTracks: project.audioTracks.filter((track) => track.assetId !== assetId),
      }) : project);
      return applyProjects(state, projects, 'Eliminar audio');
    }),
    updateAudioAsset: (assetId, patch) => set((state) => {
      const projects = state.projects.map((project) => project.id === state.currentProjectId ? projectWithUpdatedTime(project, { audioAssets: project.audioAssets.map((asset) => asset.id === assetId ? { ...asset, ...patch } : asset) }) : project);
      return applyProjects(state, projects, 'Actualizar asset de audio');
    }),
    duplicateAudioAsset: (assetId) => {
      const state = get();
      const project = state.projects.find((item) => item.id === state.currentProjectId);
      const source = project?.audioAssets.find((asset) => asset.id === assetId);
      if (!project || !source) return null;
      const copy: AudioAsset = { ...clone(source), id: makeId('audio-asset'), name: `${source.name} · copia`, createdAt: now(), favorite: false };
      set((current) => {
        const projects = current.projects.map((item) => item.id === current.currentProjectId ? projectWithUpdatedTime(item, { audioAssets: [...item.audioAssets, copy] }) : item);
        return applyProjects(current, projects, 'Duplicar asset de audio');
      });
      return copy.id;
    },
    toggleAudioAssetFavorite: (assetId) => set((state) => {
      const projects = state.projects.map((project) => project.id === state.currentProjectId ? projectWithUpdatedTime(project, { audioAssets: project.audioAssets.map((asset) => asset.id === assetId ? { ...asset, favorite: !asset.favorite } : asset) }) : project);
      return applyProjects(state, projects, 'Marcar favorito de audio');
    }),
    addAudioTrack: (track) => set((state) => {
      const projects = state.projects.map((project) => project.id === state.currentProjectId ? projectWithUpdatedTime(project, { audioTracks: [...project.audioTracks, track] }) : project);
      return applyProjects(state, projects, 'Añadir pista de audio');
    }),
    removeAudioTrack: (trackId) => set((state) => {
      const projects = state.projects.map((project) => project.id === state.currentProjectId ? projectWithUpdatedTime(project, { audioTracks: project.audioTracks.filter((track) => track.id !== trackId) }) : project);
      return applyProjects(state, projects, 'Eliminar pista de audio');
    }),
    updateAudioTrack: (trackId, patch) => set((state) => {
      const projects = state.projects.map((project) => project.id === state.currentProjectId ? projectWithUpdatedTime(project, { audioTracks: project.audioTracks.map((track) => track.id === trackId ? { ...track, ...patch } : track) }) : project);
      return applyProjects(state, projects, 'Actualizar clip de audio');
    }),
    reorderAudioTrack: (trackId, targetIndex) => set((state) => {
      const project = state.projects.find((item) => item.id === state.currentProjectId);
      if (!project) return {};
      const audioTracks = project.audioTracks.slice();
      const sourceIndex = audioTracks.findIndex((track) => track.id === trackId);
      if (sourceIndex < 0) return {};
      const [track] = audioTracks.splice(sourceIndex, 1);
      const insertionIndex = Math.max(0, Math.min(audioTracks.length, Math.round(targetIndex)));
      audioTracks.splice(insertionIndex, 0, track);
      if (audioTracks.every((item, index) => item.id === project.audioTracks[index]?.id)) return {};
      const projects = state.projects.map((item) => item.id === state.currentProjectId ? projectWithUpdatedTime(item, { audioTracks }) : item);
      return applyProjects(state, projects, 'Reordenar pista de audio');
    }),
    duplicateAudioTrack: (trackId) => {
      const state = get();
      const project = state.projects.find((item) => item.id === state.currentProjectId);
      const source = project?.audioTracks.find((track) => track.id === trackId);
      if (!project || !source) return null;
      const duration = source.end - source.start;
      const copy: AudioTrack = { ...clone(source), id: makeId('audio'), name: `${source.name} · copia`, start: Math.min(project.duration - duration, source.end + .1), end: Math.min(project.duration, source.end + .1 + duration) };
      set((current) => {
        const projects = current.projects.map((item) => item.id === current.currentProjectId ? projectWithUpdatedTime(item, { audioTracks: [...item.audioTracks, copy] }) : item);
        return applyProjects(current, projects, 'Duplicar clip de audio');
      });
      return copy.id;
    },
    splitAudioTrack: (trackId, at) => {
      const state = get();
      const project = state.projects.find((item) => item.id === state.currentProjectId);
      const source = project?.audioTracks.find((track) => track.id === trackId);
      if (!source || at <= source.start + .1 || at >= source.end - .1) return null;
      const second: AudioTrack = { ...clone(source), id: makeId('audio'), name: `${source.name} · tramo 2`, start: at, clipOffset: (source.clipOffset ?? 0) + (at - source.start) * (source.speed ?? 1) };
      set((current) => {
        const projects = current.projects.map((item) => item.id === current.currentProjectId ? projectWithUpdatedTime(item, { audioTracks: item.audioTracks.flatMap((track) => track.id === trackId ? [{ ...track, end: at }, second] : [track]) }) : item);
        return applyProjects(current, projects, 'Dividir clip de audio');
      });
      return second.id;
    },
    toggleVoiceFavorite: (voiceId) => set((state) => {
      const project = state.projects.find((item) => item.id === state.currentProjectId);
      if (!project) return {};
      const favoriteVoiceIds = project.favoriteVoiceIds ?? [];
      const next = favoriteVoiceIds.includes(voiceId) ? favoriteVoiceIds.filter((id) => id !== voiceId) : [...favoriteVoiceIds, voiceId];
      const projects = state.projects.map((item) => item.id === state.currentProjectId ? projectWithUpdatedTime(item, { favoriteVoiceIds: next }) : item);
      return applyProjects(state, projects, 'Marcar voz favorita');
    }),
    updateVoiceProfile: (profileId, patch) => set((state) => {
      const projects = state.projects.map((project) => project.id === state.currentProjectId ? projectWithUpdatedTime(project, { voiceProfiles: project.voiceProfiles.map((profile) => profile.id === profileId ? { ...profile, ...patch } : profile) }) : project);
      return applyProjects(state, projects, 'Actualizar perfil de voz');
    }),
    updateSubtitles: (subtitles) => set((state) => {
      const projects = state.projects.map((project) => project.id === state.currentProjectId ? projectWithSubtitleTimeline(project, subtitles) : project);
      return applyProjects(state, projects, 'Actualizar subtítulos');
    }),
    addSubtitle: (cue) => set((state) => {
      const project = state.projects.find((item) => item.id === state.currentProjectId);
      if (!project) return {};
      const cues = [...timelineSubtitleCues(project).filter((item) => item.id !== cue.id), cue];
      const projects = state.projects.map((item) => item.id === state.currentProjectId ? projectWithSubtitleTimeline(item, cues) : item);
      return applyProjects(state, projects, 'AÃ±adir subtÃ­tulo');
    }),
    updateSubtitle: (cueId, patch) => set((state) => {
      const project = state.projects.find((item) => item.id === state.currentProjectId);
      if (!project || !timelineSubtitleCues(project).some((cue) => cue.id === cueId)) return {};
      const cues = timelineSubtitleCues(project).map((cue) => cue.id === cueId ? { ...cue, ...patch, id: cue.id } : cue);
      const projects = state.projects.map((item) => item.id === state.currentProjectId ? projectWithSubtitleTimeline(item, cues) : item);
      return applyProjects(state, projects, 'Editar subtÃ­tulo');
    }),
    removeSubtitle: (cueId) => set((state) => {
      const project = state.projects.find((item) => item.id === state.currentProjectId);
      if (!project) return {};
      const cues = timelineSubtitleCues(project).filter((cue) => cue.id !== cueId);
      const projects = state.projects.map((item) => item.id === state.currentProjectId ? projectWithSubtitleTimeline(item, cues) : item);
      return applyProjects(state, projects, 'Eliminar subtÃ­tulo');
    }),
    addProject: (project = makeBlankProject()) => {
      set((state) => ({ ...applyProjects(state, [...state.projects, project], 'Crear proyecto'), currentProjectId: project.id, selectedSceneId: project.scenes[0]?.id ?? '', selectedElementId: null, selectedElementIds: [], selectedLibraryAssetKey: null, currentView: 'editor', currentTime: 0 }));
      return project.id;
    },
    duplicateCurrentProject: () => {
      const source = get().projects.find((project) => project.id === get().currentProjectId) ?? demoProject;
      const copy: Project = clone({ ...source, id: makeId('project'), name: `${source.name} · copia`, createdAt: now(), updatedAt: now() });
      set((state) => ({ ...applyProjects(state, [...state.projects, copy], 'Duplicar proyecto'), currentProjectId: copy.id, selectedSceneId: copy.scenes[0]?.id ?? '', selectedElementId: null, selectedElementIds: [], selectedLibraryAssetKey: null, currentView: 'editor', currentTime: 0 }));
      return copy.id;
    },
    deleteProject: (id) => set((state) => {
      const remaining = state.projects.filter((project) => project.id !== id);
      const next = remaining[0] ?? demoProject;
      const projects = remaining.length ? remaining : [demoProject];
      return { ...applyProjects(state, projects, 'Eliminar proyecto'), currentProjectId: remaining.length ? (state.currentProjectId === id ? next.id : state.currentProjectId) : demoProject.id, selectedSceneId: next.scenes[0]?.id ?? '', selectedElementId: null, selectedElementIds: [], selectedLibraryAssetKey: null, currentView: 'dashboard' };
    }),
    importProject: (project) => set((state) => {
      const projects = [...state.projects.filter((item) => item.id !== project.id), project];
      return { ...applyProjects(state, projects, 'Importar proyecto'), currentProjectId: project.id, selectedSceneId: project.scenes[0]?.id ?? '', selectedElementId: null, selectedElementIds: [], selectedLibraryAssetKey: null, currentView: 'editor', currentTime: 0 };
    }),
    hydrateMedia: async () => {
      const state = get();
      const projects = await hydrateProjectsMedia(state.projects);
      set((current) => ({ projects: current.projects.map((project) => projects.find((item) => item.id === project.id) ?? project) }));
    },
    beginHistoryAction: (label) => set((state) => state.historyTransaction ? {} : { historyTransaction: { snapshot: snapshotOf(state), label } }),
    endHistoryAction: () => set((state) => {
      const transaction = state.historyTransaction;
      if (!transaction) return {};
      const next = changed(transaction.snapshot.projects, state.projects) ? { historyPast: [...state.historyPast, { snapshot: transaction.snapshot, label: transaction.label }].slice(-80), historyFuture: [] } : {};
      return { ...next, historyTransaction: null };
    }),
    undo: () => set((state) => {
      const entry = state.historyPast.at(-1);
      if (!entry) return {};
      const current = snapshotOf(state);
      return { ...entry.snapshot, historyPast: state.historyPast.slice(0, -1), historyFuture: [...state.historyFuture, { snapshot: current, label: entry.label }], historyTransaction: null };
    }),
    redo: () => set((state) => {
      const entry = state.historyFuture.at(-1);
      if (!entry) return {};
      const current = snapshotOf(state);
      return { ...entry.snapshot, historyPast: [...state.historyPast, { snapshot: current, label: entry.label }], historyFuture: state.historyFuture.slice(0, -1), historyTransaction: null };
    }),
    clearHistory: () => set({ historyPast: [], historyFuture: [], historyTransaction: null }),
    showNotice: (notice) => set({ notice }),
    clearNotice: () => set({ notice: null }),
  };
});

function sceneStart(project: Project, sceneId: string): number {
  return project.scenes.slice(0, Math.max(0, project.scenes.findIndex((scene) => scene.id === sceneId))).reduce((sum, scene) => sum + scene.duration, 0);
}

function timelineSubtitleCues(project: Project): SubtitleCue[] {
  return project.scenes.flatMap((scene) => {
    const offset = sceneStart(project, scene.id);
    return scene.subtitles.map((cue) => ({ ...cue, start: offset + cue.start, end: offset + cue.end }));
  });
}

function sceneAtSubtitleTime(project: Project, time: number): Scene {
  const safeTime = Math.max(0, Math.min(project.duration, time));
  return project.scenes.find((scene) => {
    const offset = sceneStart(project, scene.id);
    return safeTime >= offset && safeTime < offset + scene.duration;
  }) ?? project.scenes.at(-1) ?? project.scenes[0];
}

function normalizeSubtitleForScene(project: Project, scene: Scene, cue: SubtitleCue): SubtitleCue {
  const fps = Math.max(1, project.fps);
  const frame = timelineFrameDuration(fps);
  const offset = sceneStart(project, scene.id);
  const start = Math.max(0, Math.min(Math.max(0, scene.duration - frame), Math.round((cue.start - offset) * fps) / fps));
  const end = Math.max(start + frame, Math.min(scene.duration, Math.round((cue.end - offset) * fps) / fps));
  return { ...cue, text: cue.text.trim() || 'Nuevo subtÃ­tulo', start, end };
}

function projectWithSubtitleTimeline(project: Project, cues: SubtitleCue[]): Project {
  const scenes = project.scenes.map((scene) => ({ ...scene, subtitles: [] as SubtitleCue[] }));
  cues.forEach((cue) => {
    const target = sceneAtSubtitleTime(project, cue.start);
    const scene = scenes.find((item) => item.id === target.id);
    if (scene) scene.subtitles.push(normalizeSubtitleForScene(project, target, cue));
  });
  const nextProject = { ...project, scenes };
  return projectWithUpdatedTime(project, { scenes, subtitles: timelineSubtitleCues(nextProject) });
}

if (typeof window !== 'undefined') {
  useStudioStore.subscribe((state) => queuePersistStudioState({ projects: state.projects, currentProjectId: state.currentProjectId, theme: state.theme }));
  const state = useStudioStore.getState();
  queuePersistStudioState({ projects: state.projects, currentProjectId: state.currentProjectId, theme: state.theme });
}
