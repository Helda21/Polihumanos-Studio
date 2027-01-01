import type { MediaKind } from '../types/project';

export const SUPPORTED_MEDIA_EXTENSIONS = ['.mp4', '.mov', '.webm', '.mkv', '.avi', '.png', '.jpg', '.jpeg', '.webp', '.svg', '.wav', '.mp3', '.aac', '.m4a', '.ogg'] as const;
export const SUPPORTED_MEDIA_ACCEPT = SUPPORTED_MEDIA_EXTENSIONS.join(',');

const MIME_BY_EXTENSION: Record<string, string> = {
  '.mp4': 'video/mp4', '.mov': 'video/quicktime', '.webm': 'video/webm', '.mkv': 'video/x-matroska', '.avi': 'video/x-msvideo',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml',
  '.wav': 'audio/wav', '.mp3': 'audio/mpeg', '.aac': 'audio/aac', '.m4a': 'audio/mp4', '.ogg': 'audio/ogg',
};

export interface DetectedMediaType {
  kind: MediaKind;
  mimeType: string;
  extension: string;
  directlyPlayable: boolean;
}

export interface InspectedMediaFile extends DetectedMediaType {
  name: string;
  sizeBytes: number;
  width?: number;
  height?: number;
  duration?: number;
  sha256?: string;
}

const extensionOf = (name: string): string => {
  const match = name.toLowerCase().match(/\.[a-z0-9]+$/);
  return match?.[0] ?? '';
};

const kindForMime = (mimeType: string): MediaKind | undefined => mimeType.startsWith('video/') ? 'video' : mimeType.startsWith('image/') ? 'image' : mimeType.startsWith('audio/') ? 'audio' : undefined;

export const classifyMediaFile = (file: Pick<File, 'name' | 'type'>): DetectedMediaType | null => {
  const extension = extensionOf(file.name);
  const mimeType = file.type || MIME_BY_EXTENSION[extension] || '';
  const kind = kindForMime(mimeType) ?? (extension.startsWith('.mp4') || extension === '.mov' || extension === '.webm' || extension === '.mkv' || extension === '.avi' ? 'video' : extension === '.png' || extension === '.jpg' || extension === '.jpeg' || extension === '.webp' || extension === '.svg' ? 'image' : extension === '.wav' || extension === '.mp3' || extension === '.aac' || extension === '.m4a' || extension === '.ogg' ? 'audio' : undefined);
  if (!kind || !SUPPORTED_MEDIA_EXTENSIONS.includes(extension as typeof SUPPORTED_MEDIA_EXTENSIONS[number])) return null;
  const normalizedMime = MIME_BY_EXTENSION[extension] ?? mimeType;
  const directlyPlayable = kind === 'image' || normalizedMime === 'video/mp4' || normalizedMime === 'video/webm' || normalizedMime === 'audio/wav' || normalizedMime === 'audio/mpeg' || normalizedMime === 'audio/ogg' || normalizedMime === 'audio/mp4';
  return { kind, mimeType: normalizedMime, extension, directlyPlayable };
};

export const sanitizeFileName = (name: string): string => name.replace(/[<>:"/\\|?*\u0000-\u001F]/g, '_').trim() || 'recurso';

const readImageDimensions = (file: File): Promise<{ width?: number; height?: number }> => new Promise((resolve) => {
  const url = URL.createObjectURL(file);
  const image = new Image();
  image.onload = () => { URL.revokeObjectURL(url); resolve({ width: image.naturalWidth || undefined, height: image.naturalHeight || undefined }); };
  image.onerror = () => { URL.revokeObjectURL(url); resolve({}); };
  image.src = url;
});

const readMediaDuration = (file: File, kind: MediaKind): Promise<{ duration?: number; width?: number; height?: number }> => new Promise((resolve) => {
  const url = URL.createObjectURL(file);
  const media = document.createElement(kind === 'video' ? 'video' : 'audio');
  media.preload = 'metadata';
  media.onloadedmetadata = () => { URL.revokeObjectURL(url); resolve({ duration: Number.isFinite(media.duration) ? media.duration : undefined, width: kind === 'video' ? (media as HTMLVideoElement).videoWidth || undefined : undefined, height: kind === 'video' ? (media as HTMLVideoElement).videoHeight || undefined : undefined }); };
  media.onerror = () => { URL.revokeObjectURL(url); resolve({}); };
  media.src = url;
});

const digest = async (file: File): Promise<string | undefined> => {
  if (typeof crypto === 'undefined' || !crypto.subtle) return undefined;
  const bytes = await file.arrayBuffer();
  const hash = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(hash), (value) => value.toString(16).padStart(2, '0')).join('');
};

export const inspectMediaFile = async (file: File): Promise<InspectedMediaFile> => {
  const detected = classifyMediaFile(file);
  if (!detected) throw new Error('Formato multimedia no compatible.');
  const dimensions = detected.kind === 'image' ? await readImageDimensions(file) : await readMediaDuration(file, detected.kind);
  return { ...detected, name: sanitizeFileName(file.name), sizeBytes: file.size, ...dimensions, sha256: await digest(file) };
};

export const formatBytes = (bytes: number): string => {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(1)} GB`;
};
