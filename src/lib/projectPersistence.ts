import { getProjectValidationMessage, parseProject } from './projectSchema';
import { blobToDataUrl, dataUrlToBlob, getMediaBlob, hydrateProjectMedia, mediaStorageKey, prepareProjectForPersistence, putMediaBlob, CURRENT_STATE_KEY, LEGACY_STATE_KEY } from './mediaStorage';
import type { AudioAsset, ImportedAsset, Project, ThemeMode } from '../types/project';

export const PROJECT_TRANSFER_FORMAT = 'polihumanos-project';
export const PROJECT_TRANSFER_VERSION = 1;
export const MAX_TRANSFER_FILE_BYTES = 250 * 1024 * 1024;

export interface PersistedStudioState {
  storageVersion: 2;
  savedAt: string;
  origin: string;
  projects: Project[];
  currentProjectId: string;
  theme: ThemeMode;
}

export interface ProjectTransferFile {
  storageKey: string;
  name: string;
  mimeType: string;
  dataUrl: string;
}

export interface ProjectTransferBundle {
  format: typeof PROJECT_TRANSFER_FORMAT;
  version: typeof PROJECT_TRANSFER_VERSION;
  exportedAt: string;
  origin: string;
  project: Project;
  files: ProjectTransferFile[];
}

const clone = <T,>(value: T): T => JSON.parse(JSON.stringify(value)) as T;

const parseStoredCandidate = (value: string | null): PersistedStudioState | null => {
  if (!value) return null;
  try {
    const raw = JSON.parse(value) as { projects?: unknown[]; currentProjectId?: string; theme?: ThemeMode; savedAt?: string; origin?: string };
    const projects = (raw.projects ?? []).flatMap((project) => {
      try { return [parseProject(project)]; } catch { return []; }
    });
    if (!projects.length) return null;
    return { storageVersion: 2, savedAt: raw.savedAt ?? new Date().toISOString(), origin: raw.origin ?? window.location.origin, projects, currentProjectId: raw.currentProjectId ?? projects[0].id, theme: raw.theme === 'light' ? 'light' : 'dark' };
  } catch {
    return null;
  }
};

export const readStoredStudioState = (): Pick<PersistedStudioState, 'projects' | 'currentProjectId' | 'theme'> | null => {
  if (typeof window === 'undefined') return null;
  try {
    const current = parseStoredCandidate(window.localStorage.getItem(CURRENT_STATE_KEY));
    const legacy = parseStoredCandidate(window.localStorage.getItem(LEGACY_STATE_KEY));
    const stored = current ?? legacy;
    return stored ? { projects: stored.projects, currentProjectId: stored.currentProjectId, theme: stored.theme } : null;
  } catch {
    return null;
  }
};

let persistenceQueue: Promise<void> = Promise.resolve();

export const queuePersistStudioState = (state: Pick<PersistedStudioState, 'projects' | 'currentProjectId' | 'theme'>): void => {
  if (typeof window === 'undefined') return;
  const snapshot = clone(state);
  persistenceQueue = persistenceQueue.then(async () => {
    const projects = await Promise.all(snapshot.projects.map(prepareProjectForPersistence));
    const payload: PersistedStudioState = { storageVersion: 2, savedAt: new Date().toISOString(), origin: window.location.origin, projects, currentProjectId: snapshot.currentProjectId, theme: snapshot.theme };
    const serialized = JSON.stringify(payload);
    window.localStorage.setItem(CURRENT_STATE_KEY, serialized);
    // Keep the old key as a slim, recoverable migration path. It contains the same manifest, not media bytes.
    window.localStorage.setItem(LEGACY_STATE_KEY, serialized);
  }).catch(() => {
    // A full browser quota must not break editing. The explicit transfer action remains available.
  });
};

const assetFile = async (project: Project, asset: ImportedAsset | AudioAsset, kind: string): Promise<{ asset: typeof asset; file?: ProjectTransferFile }> => {
  const storageKey = asset.storageKey ?? mediaStorageKey(project.id, `${kind}-${asset.id}`);
  const hydrated = asset.dataUrl.startsWith('data:') ? asset : await hydrateProjectMedia({ ...project, assets: kind === 'image' ? [asset as ImportedAsset] : [], audioAssets: kind === 'audio' ? [asset as AudioAsset] : [] }).then((item) => kind === 'image' ? item.assets[0] as typeof asset : item.audioAssets[0] as typeof asset);
  if (!hydrated.dataUrl.startsWith('data:')) return { asset: { ...hydrated, storageKey } as typeof asset };
  return { asset: { ...hydrated, storageKey } as typeof asset, file: { storageKey, name: hydrated.originalFileName ?? hydrated.name, mimeType: hydrated.dataUrl.match(/^data:([^;]+)/)?.[1] ?? 'application/octet-stream', dataUrl: hydrated.dataUrl } };
};

export const createProjectTransfer = async (project: Project): Promise<ProjectTransferBundle> => {
  const hydrated = await hydrateProjectMedia(project);
  const files: ProjectTransferFile[] = [];
  const assets: ImportedAsset[] = [];
  for (const asset of hydrated.assets) {
    const result = await assetFile(hydrated, asset, 'image');
    assets.push(result.asset as ImportedAsset);
    if (result.file) files.push(result.file);
  }
  const audioAssets: AudioAsset[] = [];
  for (const asset of hydrated.audioAssets) {
    const result = await assetFile(hydrated, asset, 'audio');
    audioAssets.push(result.asset as AudioAsset);
    if (result.file) files.push(result.file);
  }
  for (const asset of hydrated.mediaAssets ?? []) {
    const blob = await getMediaBlob(asset.storageKey);
    if (!blob) continue;
    files.push({ storageKey: asset.storageKey, name: asset.originalFileName, mimeType: blob.type || asset.mimeType, dataUrl: await blobToDataUrl(blob) });
  }
  return { format: PROJECT_TRANSFER_FORMAT, version: PROJECT_TRANSFER_VERSION, exportedAt: new Date().toISOString(), origin: typeof window === 'undefined' ? 'unknown' : window.location.origin, project: { ...hydrated, assets, audioAssets }, files };
};

export const parseProjectTransfer = (value: unknown): ProjectTransferBundle => {
  if (!value || typeof value !== 'object') throw new Error('El archivo de transferencia no es un objeto JSON.');
  const raw = value as Partial<ProjectTransferBundle>;
  if (raw.format !== PROJECT_TRANSFER_FORMAT || raw.version !== PROJECT_TRANSFER_VERSION || !raw.project || !Array.isArray(raw.files)) throw new Error('El archivo no es una transferencia Polihumanos Studio v0.4 válida.');
  const project = parseProject(raw.project);
  if (raw.files.length > 1000) throw new Error('La transferencia contiene demasiados recursos multimedia.');
  let totalBytes = 0;
  const files = raw.files.map((file) => {
    if (!file || typeof file !== 'object' || typeof file.storageKey !== 'string' || typeof file.dataUrl !== 'string' || typeof file.name !== 'string' || typeof file.mimeType !== 'string') throw new Error('La transferencia contiene un recurso multimedia incompleto.');
    if (!/^project\/[a-zA-Z0-9._%/-]+$/.test(file.storageKey) || file.name.length === 0 || file.name.length > 255 || /[\u0000-\u001F]/.test(file.name) || !file.dataUrl.startsWith('data:')) throw new Error(`El recurso ${file.name || 'sin nombre'} tiene una referencia insegura.`);
    const blob = dataUrlToBlob(file.dataUrl);
    if (blob.size > MAX_TRANSFER_FILE_BYTES) throw new Error(`El recurso ${file.name} supera el límite local de 250 MB.`);
    totalBytes += blob.size;
    if (totalBytes > 500 * 1024 * 1024) throw new Error('La transferencia supera el límite local total de 500 MB.');
    return { storageKey: file.storageKey, name: file.name, mimeType: file.mimeType, dataUrl: file.dataUrl };
  });
  return { format: PROJECT_TRANSFER_FORMAT, version: PROJECT_TRANSFER_VERSION, exportedAt: typeof raw.exportedAt === 'string' ? raw.exportedAt : new Date().toISOString(), origin: typeof raw.origin === 'string' ? raw.origin : 'unknown', project, files };
};

const fileByKey = (files: ProjectTransferFile[]): Map<string, ProjectTransferFile> => new Map(files.map((file) => [file.storageKey, file]));

export const importProjectTransfer = async (bundle: ProjectTransferBundle): Promise<Project> => {
  const project = clone(bundle.project);
  const files = fileByKey(bundle.files);
  const importedKey = (kind: string, id: string): string => mediaStorageKey(project.id, `${kind}-${id}`);
  const register = async (oldKey: string | undefined, kind: string, id: string): Promise<string | undefined> => {
    if (!oldKey) return undefined;
    const file = files.get(oldKey);
    if (!file) return oldKey;
    const nextKey = importedKey(kind, id);
    await putMediaBlob(nextKey, dataUrlToBlob(file.dataUrl), { name: file.name, createdAt: new Date().toISOString() });
    return nextKey;
  };
  const assets = await Promise.all(project.assets.map(async (asset) => {
    const storageKey = await register(asset.storageKey, 'image', asset.id);
    const file = asset.storageKey ? files.get(asset.storageKey) : undefined;
    return { ...asset, storageKey, dataUrl: file?.dataUrl ?? asset.dataUrl };
  }));
  const audioAssets = await Promise.all(project.audioAssets.map(async (asset) => {
    const storageKey = await register(asset.storageKey, 'audio', asset.id);
    const file = asset.storageKey ? files.get(asset.storageKey) : undefined;
    return { ...asset, storageKey, dataUrl: file?.dataUrl ?? asset.dataUrl };
  }));
  const mediaAssets = await Promise.all((project.mediaAssets ?? []).map(async (asset) => {
    const storageKey = await register(asset.storageKey, asset.kind, asset.id);
    const file = asset.storageKey ? files.get(asset.storageKey) : undefined;
    return { ...asset, storageKey: storageKey ?? asset.storageKey, status: file || storageKey ? 'ready' as const : 'missing' as const };
  }));
  const tracks = project.audioTracks.map((track) => ({ ...track, assetId: track.assetId ? track.assetId : undefined }));
  return parseProject({ ...project, schemaVersion: '0.4.0', assets, audioAssets, mediaAssets, audioTracks: tracks });
};

export const projectTransferError = (error: unknown): string => getProjectValidationMessage(error);
