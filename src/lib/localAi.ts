import type { LocalAIGenerationJob, LocalAIGenerationRequest, LocalAIHealth, LocalAIModel, LocalAIProvider } from '../types/localAi';

export const LOCAL_AI_URL = 'http://127.0.0.1:8765';

class LocalAIRequestError extends Error {
  code?: string;
  details?: unknown;

  constructor(message: string, code?: string, details?: unknown) {
    super(message);
    this.name = 'LocalAIRequestError';
    this.code = code;
    this.details = details;
  }
}

async function requestJson<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${LOCAL_AI_URL}${path}`, { ...init, headers: { 'Content-Type': 'application/json', ...(init?.headers ?? {}) } });
  } catch {
    throw new LocalAIRequestError('El motor local no está escuchando en 127.0.0.1:8765.', 'offline');
  }
  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    const detail = typeof body.detail === 'object' ? body.detail : undefined;
    throw new LocalAIRequestError(detail?.message ?? body.detail ?? `El motor local respondió ${response.status}.`, detail?.code, detail);
  }
  return body as T;
}

export const getLocalAIHealth = () => requestJson<LocalAIHealth>('/health');
export const getLocalAIModels = () => requestJson<{ models: LocalAIModel[] }>('/models');
export const getLocalAIProviders = () => requestJson<{ providers: LocalAIProvider[] }>('/providers');
export const verifyLocalAIModel = (modelId: string) => requestJson<LocalAIModel>(`/models/${encodeURIComponent(modelId)}/verify`, { method: 'POST', body: '{}' });
export const activateLocalAIModel = (modelId: string) => requestJson<LocalAIModel>(`/models/${encodeURIComponent(modelId)}/activate`, { method: 'POST', body: '{}' });
export const deactivateLocalAIModel = (modelId: string) => requestJson<LocalAIModel>(`/models/${encodeURIComponent(modelId)}/deactivate`, { method: 'POST', body: '{}' });
export const requestLocalAIModelInstall = (modelId: string) => requestJson<{ code: string; message: string; requirements: string[] }>(`/models/${encodeURIComponent(modelId)}/install`, { method: 'POST', body: JSON.stringify({ authorized: false }) });
export const generateLocalVoice = (request: LocalAIGenerationRequest) => requestJson<LocalAIGenerationJob>('/generate', { method: 'POST', body: JSON.stringify(request) });
export const getLocalAIJob = (jobId: string) => requestJson<LocalAIGenerationJob>(`/jobs/${encodeURIComponent(jobId)}`);
export const cancelLocalAIJob = (jobId: string) => requestJson<LocalAIGenerationJob>(`/jobs/${encodeURIComponent(jobId)}/cancel`, { method: 'POST', body: '{}' });
export const localAIAudioUrl = (jobId: string, format: 'wav' | 'mp3' = 'wav') => `${LOCAL_AI_URL}/audio/${encodeURIComponent(jobId)}?format=${format}`;

export async function waitForLocalAIJob(jobId: string, onUpdate?: (job: LocalAIGenerationJob) => void, signal?: AbortSignal): Promise<LocalAIGenerationJob> {
  for (;;) {
    if (signal?.aborted) throw new LocalAIRequestError('La generación fue cancelada.', 'cancelled');
    const job = await getLocalAIJob(jobId);
    onUpdate?.(job);
    if (job.state === 'completed') return job;
    if (job.state === 'cancelled') throw new LocalAIRequestError(job.message || 'La generación fue cancelada.', 'cancelled', job);
    if (job.state === 'error') throw new LocalAIRequestError(job.message || 'La generación local falló.', 'generation_error', job);
    await new Promise<void>((resolve, reject) => {
      const timer = window.setTimeout(resolve, 350);
      signal?.addEventListener('abort', () => { window.clearTimeout(timer); reject(new LocalAIRequestError('La generación fue cancelada.', 'cancelled')); }, { once: true });
    });
  }
}

export { LocalAIRequestError };
