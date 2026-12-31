export type LocalAIConnectionState = 'checking' | 'offline' | 'online' | 'error';
export type LocalAIModelState = 'not-installed' | 'requires-model' | 'installed' | 'active' | 'blocked' | 'error';
export type LocalAIProviderState = 'not-installed' | 'requires-model' | 'ready' | 'blocked' | 'error';
export type LocalAIJobState = 'queued' | 'processing' | 'completed' | 'cancelled' | 'error';

export interface LocalAIHardwareInfo {
  platform: string;
  pythonVersion: string;
  cpu: string;
  memoryGb?: number;
  gpus: string[];
}

export interface LocalAIHealth {
  service: string;
  version: string;
  host: string;
  port: number;
  modelRoot: string;
  cacheRoot: string;
  hardware: LocalAIHardwareInfo;
  providerCount: number;
}

export interface LocalAIModel {
  id: string;
  name: string;
  version: string;
  provider: 'local-kokoro' | 'local-piper';
  license: string;
  downloadSizeBytes?: number;
  diskSpaceBytes?: number;
  languages: string[];
  device: 'cpu' | 'cuda' | 'auto';
  state: LocalAIModelState;
  compatibility: 'compatible' | 'blocked' | 'unknown';
  message: string;
  voices: string[];
}

export interface LocalAIProvider {
  id: 'local-kokoro' | 'local-piper';
  name: string;
  state: LocalAIProviderState;
  message: string;
  modelId?: string;
  voices: string[];
  device: 'cpu' | 'cuda' | 'auto';
  license: string;
}

export interface LocalAIGenerationRequest {
  text: string;
  provider: 'local-kokoro' | 'local-piper';
  voice: string;
  speed: number;
  pronunciation?: Record<string, string>;
  cacheKey?: string;
}

export interface LocalAIGenerationJob {
  id: string;
  state: LocalAIJobState;
  progress: number;
  provider: string;
  voice: string;
  text: string;
  message: string;
  outputUrl?: string;
  duration?: number;
  sampleRate?: number;
  sizeBytes?: number;
  peak?: number;
  silent?: boolean;
  cacheHit?: boolean;
}

export interface LocalAIStatus {
  connection: LocalAIConnectionState;
  health?: LocalAIHealth;
  models: LocalAIModel[];
  providers: LocalAIProvider[];
  error?: string;
}
