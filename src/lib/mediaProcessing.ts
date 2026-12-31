import { LOCAL_AI_URL } from './localAi';

export type MediaJobState = 'pending' | 'processing' | 'completed' | 'cancelled' | 'error';
export type MediaOperation = 'thumbnail' | 'frame' | 'mosaic' | 'extract-audio' | 'convert' | 'proxy' | 'normalize-audio';

export interface MediaDiagnostics {
  state: 'ready' | 'missing';
  ffmpeg: { path?: string | null; version?: string | null };
  ffprobe: { path?: string | null; version?: string | null };
  codecCount: number;
  codecs: string[];
  storageRoot: string;
  maxUploadBytes: number;
  activeJobs: number;
  totalJobs: number;
  concurrency: number;
  license?: string;
}

export interface MediaInspection {
  name: string;
  kind: 'video' | 'image' | 'audio' | 'unknown';
  mimeType: string;
  containerFormat?: string;
  sizeBytes: number;
  sha256?: string;
  duration?: number | null;
  width?: number | null;
  height?: number | null;
  fps?: number | null;
  variableFrameRate?: boolean;
  videoCodec?: string | null;
  audioCodec?: string | null;
  bitrate?: number | null;
  aspectRatio?: string | null;
  orientation?: 'landscape' | 'portrait' | 'square' | 'unknown';
  rotation?: number;
  hasAudio?: boolean;
  sampleRate?: number | null;
  audioChannels?: number | null;
  audioAnalysis?: {
    available: boolean;
    sampleRate?: number;
    sampleCount?: number;
    duration?: number;
    rms?: number;
    rmsDb?: number | null;
    peak?: number;
    peakDb?: number | null;
    nonSilentRatio?: number;
    thresholdDb?: number;
    silent?: boolean | null;
    reason?: string;
  } | null;
  streamCount?: number;
  directlyPlayable?: boolean;
  diagnostics?: MediaDiagnostics;
}

export interface MediaJobArtifact {
  name: string;
  mimeType: string;
  sizeBytes: number;
  sha256: string;
  metadata?: MediaInspection;
  downloadUrl: string;
}

export interface MediaJob {
  id: string;
  operation: MediaOperation;
  state: MediaJobState;
  progress: number;
  message: string;
  error?: string | null;
  metadata?: MediaInspection | null;
  artifacts: MediaJobArtifact[];
}

export class MediaProcessingError extends Error {
  code?: string;
  details?: unknown;

  constructor(message: string, code?: string, details?: unknown) {
    super(message);
    this.name = 'MediaProcessingError';
    this.code = code;
    this.details = details;
  }
}

const parseError = (body: unknown, fallback: string): { message: string; code?: string } => {
  if (!body || typeof body !== 'object') return { message: fallback };
  const record = body as { detail?: unknown };
  if (!record.detail || typeof record.detail !== 'object') return { message: typeof record.detail === 'string' ? record.detail : fallback };
  const detail = record.detail as { message?: string; code?: string };
  return { message: detail.message ?? fallback, code: detail.code };
};

const requestJson = async <T>(path: string, init?: RequestInit): Promise<T> => {
  let response: Response;
  try {
    response = await fetch(`${LOCAL_AI_URL}${path}`, init);
  } catch {
    throw new MediaProcessingError('El motor multimedia local no está escuchando en 127.0.0.1:8765.', 'offline');
  }
  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = parseError(body, `El motor multimedia respondió ${response.status}.`);
    throw new MediaProcessingError(error.message, error.code, body);
  }
  return body as T;
};

const blobRequest = async <T>(path: string, blob: Blob, filename: string): Promise<T> => requestJson<T>(path, {
  method: 'POST',
  headers: { 'Content-Type': blob.type || 'application/octet-stream', 'X-Filename': filename },
  body: blob,
});

export const getMediaDiagnostics = (): Promise<MediaDiagnostics> => requestJson<MediaDiagnostics>('/media/diagnostics');

export const inspectMediaBlob = (blob: Blob, filename: string): Promise<MediaInspection> => blobRequest<MediaInspection>(`/media/inspect?filename=${encodeURIComponent(filename)}`, blob, filename);

export const createMediaJob = (blob: Blob, filename: string, operation: MediaOperation, settings: Record<string, unknown> = {}): Promise<MediaJob> => blobRequest<MediaJob>(`/media/jobs?operation=${encodeURIComponent(operation)}&filename=${encodeURIComponent(filename)}&settings=${encodeURIComponent(JSON.stringify(settings))}`, blob, filename);

export const getMediaJob = (jobId: string): Promise<MediaJob> => requestJson<MediaJob>(`/media/jobs/${encodeURIComponent(jobId)}`);

export const cancelMediaJob = (jobId: string): Promise<MediaJob> => requestJson<MediaJob>(`/media/jobs/${encodeURIComponent(jobId)}/cancel`, { method: 'POST', body: '{}' });

export const mediaArtifactUrl = (jobId: string, artifactName: string): string => `${LOCAL_AI_URL}/media/artifacts/${encodeURIComponent(jobId)}/${encodeURIComponent(artifactName)}`;

export const fetchMediaArtifact = async (job: MediaJob, artifactName?: string): Promise<Blob> => {
  const artifact = artifactName ? job.artifacts.find((item) => item.name === artifactName) : job.artifacts[0];
  if (!artifact) throw new MediaProcessingError('El job multimedia no produjo un artefacto.', 'artifact_missing', job);
  let response: Response;
  try {
    response = await fetch(mediaArtifactUrl(job.id, artifact.name));
  } catch {
    throw new MediaProcessingError('No se pudo descargar el artefacto local.', 'offline');
  }
  if (!response.ok) throw new MediaProcessingError(`No se pudo descargar el artefacto (${response.status}).`, 'artifact_download_error');
  const result = await response.blob();
  if (!result.size) throw new MediaProcessingError('El artefacto descargado está vacío.', 'empty_artifact');
  return result;
};

export async function waitForMediaJob(jobId: string, onUpdate?: (job: MediaJob) => void, signal?: AbortSignal): Promise<MediaJob> {
  for (;;) {
    if (signal?.aborted) throw new MediaProcessingError('El procesamiento multimedia fue cancelado.', 'cancelled');
    const job = await getMediaJob(jobId);
    onUpdate?.(job);
    if (job.state === 'completed') return job;
    if (job.state === 'cancelled') throw new MediaProcessingError(job.message || 'El procesamiento multimedia fue cancelado.', 'cancelled', job);
    if (job.state === 'error') throw new MediaProcessingError(job.error || job.message || 'El procesamiento multimedia falló.', 'processing_error', job);
    await new Promise<void>((resolve, reject) => {
      const timer = globalThis.setTimeout(resolve, 350);
      signal?.addEventListener('abort', () => { globalThis.clearTimeout(timer); reject(new MediaProcessingError('El procesamiento multimedia fue cancelado.', 'cancelled')); }, { once: true });
    });
  }
}
