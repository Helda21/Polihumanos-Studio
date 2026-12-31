import type { AudioAsset, ImportedAsset, MediaAsset, Project } from '../types/project';

export const MEDIA_DB_NAME = 'polihumanos-studio-media';
export const MEDIA_DB_VERSION = 1;
export const MEDIA_STORE_NAME = 'files';
export const MEDIA_REFERENCE_PREFIX = 'media://';
export const INLINE_DATA_URL_LIMIT = 32_000;
export const LEGACY_STATE_KEY = 'polihumanos-studio-state';
export const CURRENT_STATE_KEY = 'polihumanos-studio-state-v0.4';
export const CANONICAL_STUDIO_ORIGIN = 'http://127.0.0.1:5173';

interface StoredMediaFile {
  key: string;
  blob: Blob;
  mimeType: string;
  name: string;
  sizeBytes: number;
  createdAt: string;
}

let databasePromise: Promise<IDBDatabase> | null = null;
const objectUrlCache = new Map<string, { url: string; refs: number }>();

export const isMediaReference = (value: string | undefined): boolean => Boolean(value?.startsWith(MEDIA_REFERENCE_PREFIX));
export const mediaReference = (key: string): string => `${MEDIA_REFERENCE_PREFIX}${key}`;
export const mediaStorageKey = (projectId: string, assetId: string): string => `project/${encodeURIComponent(projectId)}/asset/${encodeURIComponent(assetId)}`;

const canUseIndexedDb = (): boolean => typeof window !== 'undefined' && typeof indexedDB !== 'undefined';

const openDatabase = (): Promise<IDBDatabase> => {
  if (!canUseIndexedDb()) return Promise.reject(new Error('IndexedDB no está disponible en este entorno.'));
  if (databasePromise) return databasePromise;
  databasePromise = new Promise((resolve, reject) => {
    const request = indexedDB.open(MEDIA_DB_NAME, MEDIA_DB_VERSION);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(MEDIA_STORE_NAME)) request.result.createObjectStore(MEDIA_STORE_NAME, { keyPath: 'key' });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('No se pudo abrir IndexedDB.'));
  });
  return databasePromise;
};

const transactionRequest = <T>(operation: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> => openDatabase().then((database) => new Promise((resolve, reject) => {
  const transaction = database.transaction(MEDIA_STORE_NAME, 'readonly');
  const request = operation(transaction.objectStore(MEDIA_STORE_NAME));
  request.onsuccess = () => resolve(request.result);
  request.onerror = () => reject(request.error ?? new Error('No se pudo leer el almacén multimedia.'));
}));

export const putMediaBlob = async (key: string, blob: Blob, metadata: Pick<StoredMediaFile, 'name' | 'createdAt'> = { name: key, createdAt: new Date().toISOString() }): Promise<void> => {
  const database = await openDatabase();
  await new Promise<void>((resolve, reject) => {
    const transaction = database.transaction(MEDIA_STORE_NAME, 'readwrite');
    transaction.objectStore(MEDIA_STORE_NAME).put({ key, blob, mimeType: blob.type || 'application/octet-stream', name: metadata.name, sizeBytes: blob.size, createdAt: metadata.createdAt } satisfies StoredMediaFile);
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error ?? new Error('No se pudo guardar el recurso multimedia.'));
    transaction.onabort = () => reject(transaction.error ?? new Error('Se canceló el guardado multimedia.'));
  });
};

export const getMediaBlob = (key: string): Promise<Blob | undefined> => transactionRequest<StoredMediaFile | undefined>((store) => store.get(key)).then((record) => record?.blob);

export interface ResolvedMediaSource {
  url: string;
  storageKey?: string;
  revoke: () => void;
}

export const resolveMediaSource = async (source?: string, storageKey?: string): Promise<ResolvedMediaSource | null> => {
  if (source && !isMediaReference(source)) return { url: source, revoke: () => undefined };
  const key = storageKey ?? source?.slice(MEDIA_REFERENCE_PREFIX.length);
  if (!key || typeof URL === 'undefined' || typeof URL.createObjectURL !== 'function') return null;
  const cached = objectUrlCache.get(key);
  if (cached) {
    cached.refs += 1;
    return { url: cached.url, storageKey: key, revoke: () => releaseMediaSource(key) };
  }
  const blob = await getMediaBlob(key);
  if (!blob) return null;
  const url = URL.createObjectURL(blob);
  objectUrlCache.set(key, { url, refs: 1 });
  return { url, storageKey: key, revoke: () => releaseMediaSource(key) };
};

export const releaseMediaSource = (storageKey: string): void => {
  const cached = objectUrlCache.get(storageKey);
  if (!cached) return;
  cached.refs -= 1;
  if (cached.refs > 0) return;
  URL.revokeObjectURL(cached.url);
  objectUrlCache.delete(storageKey);
};

export const revokeAllMediaSources = (): void => {
  for (const cached of objectUrlCache.values()) URL.revokeObjectURL(cached.url);
  objectUrlCache.clear();
};

export const deleteMediaBlob = async (key: string): Promise<void> => {
  const database = await openDatabase();
  await new Promise<void>((resolve, reject) => {
    const transaction = database.transaction(MEDIA_STORE_NAME, 'readwrite');
    transaction.objectStore(MEDIA_STORE_NAME).delete(key);
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error ?? new Error('No se pudo eliminar el recurso multimedia.'));
  });
};

export const dataUrlToBlob = (dataUrl: string): Blob => {
  const [header, payload = ''] = dataUrl.split(',', 2);
  const mimeType = header.match(/^data:([^;]+)/i)?.[1] ?? 'application/octet-stream';
  if (!/;base64/i.test(header)) return new Blob([decodeURIComponent(payload)], { type: mimeType });
  const binary = atob(payload);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
  return new Blob([bytes], { type: mimeType });
};

export const blobToDataUrl = (blob: Blob): Promise<string> => new Promise((resolve, reject) => {
  const reader = new FileReader();
  reader.onload = () => resolve(String(reader.result));
  reader.onerror = () => reject(reader.error ?? new Error('No se pudo leer el recurso multimedia.'));
  reader.readAsDataURL(blob);
});

const persistInlineAsset = async <T extends { id: string; dataUrl: string; storageKey?: string; name: string; originalFileName?: string }>(projectId: string, kind: string, asset: T): Promise<T> => {
  if (!asset.dataUrl.startsWith('data:')) return asset;
  if (!asset.storageKey && asset.dataUrl.length <= INLINE_DATA_URL_LIMIT) return asset;
  const key = asset.storageKey ?? mediaStorageKey(projectId, `${kind}-${asset.id}`);
  await putMediaBlob(key, dataUrlToBlob(asset.dataUrl), { name: asset.originalFileName ?? asset.name, createdAt: new Date().toISOString() });
  return { ...asset, storageKey: key, dataUrl: mediaReference(key) };
};

export const prepareProjectForPersistence = async (project: Project): Promise<Project> => {
  const assets = await Promise.all(project.assets.map((asset) => persistInlineAsset(project.id, 'image', asset)));
  const audioAssets = await Promise.all(project.audioAssets.map((asset) => persistInlineAsset(project.id, 'audio', asset)));
  return { ...project, schemaVersion: '0.4.0', assets, audioAssets, mediaAssets: project.mediaAssets ?? [] };
};

const hydrateAsset = async <T extends { dataUrl: string; storageKey?: string }>(asset: T): Promise<T> => {
  if (!asset.storageKey || !isMediaReference(asset.dataUrl)) return asset;
  const blob = await getMediaBlob(asset.storageKey);
  if (!blob) return asset;
  return { ...asset, dataUrl: await blobToDataUrl(blob) };
};

export const hydrateProjectMedia = async (project: Project): Promise<Project> => {
  const assets = await Promise.all(project.assets.map(hydrateAsset));
  const audioAssets = await Promise.all(project.audioAssets.map(hydrateAsset));
  const mediaAssets = (project.mediaAssets ?? []).map((asset) => ({ ...asset, status: asset.status === 'missing' ? asset.status : 'ready' as const }));
  return { ...project, assets, audioAssets, mediaAssets };
};

export const hydrateProjectsMedia = async (projects: Project[]): Promise<Project[]> => Promise.all(projects.map(hydrateProjectMedia));

export const estimateMediaStorage = async (): Promise<{ usage?: number; quota?: number }> => {
  if (typeof navigator === 'undefined' || !navigator.storage?.estimate) return {};
  const estimate = await navigator.storage.estimate();
  return { usage: estimate.usage, quota: estimate.quota };
};

export const mediaAssetToStorageKey = (project: Project, asset: ImportedAsset | AudioAsset | MediaAsset): string => asset.storageKey ?? mediaStorageKey(project.id, asset.id);
