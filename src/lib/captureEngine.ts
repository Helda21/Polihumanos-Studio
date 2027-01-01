export type CaptureState = 'idle' | 'requesting' | 'previewing' | 'recording' | 'paused' | 'finalizing' | 'processing' | 'saved' | 'cancelled' | 'error';

export type CaptureEvent =
  | { type: 'REQUEST' }
  | { type: 'PREVIEW' }
  | { type: 'RECORD' }
  | { type: 'PAUSE' }
  | { type: 'RESUME' }
  | { type: 'FINALIZE' }
  | { type: 'PROCESS' }
  | { type: 'SAVED' }
  | { type: 'CANCEL' }
  | { type: 'ERROR'; message: string }
  | { type: 'RESET' };

export interface CaptureMachineState {
  state: CaptureState;
  error?: string;
}

const transitions: Record<CaptureState, Partial<Record<CaptureEvent['type'], CaptureState>>> = {
  idle: { REQUEST: 'requesting', RESET: 'idle' },
  requesting: { PREVIEW: 'previewing', ERROR: 'error', CANCEL: 'cancelled', RESET: 'idle' },
  previewing: { RECORD: 'recording', REQUEST: 'requesting', CANCEL: 'cancelled', ERROR: 'error', RESET: 'idle' },
  recording: { PAUSE: 'paused', FINALIZE: 'finalizing', CANCEL: 'cancelled', ERROR: 'error', RESET: 'idle' },
  paused: { RESUME: 'recording', FINALIZE: 'finalizing', CANCEL: 'cancelled', ERROR: 'error', RESET: 'idle' },
  finalizing: { PROCESS: 'processing', SAVED: 'saved', ERROR: 'error', CANCEL: 'cancelled', RESET: 'idle' },
  processing: { SAVED: 'saved', ERROR: 'error', CANCEL: 'cancelled', RESET: 'idle' },
  saved: { REQUEST: 'requesting', RESET: 'idle' },
  cancelled: { REQUEST: 'requesting', RESET: 'idle' },
  error: { REQUEST: 'requesting', RESET: 'idle' },
};

export const transitionCaptureState = (current: CaptureMachineState, event: CaptureEvent): CaptureMachineState => {
  if (event.type === 'ERROR') return { state: 'error', error: event.message };
  if (event.type === 'RESET') return { state: 'idle' };
  const next = transitions[current.state][event.type];
  return next ? { state: next } : current;
};

export interface CaptureRequest {
  camera: boolean;
  microphone: boolean;
  screen: boolean;
  systemAudio: boolean;
  cameraDeviceId?: string;
  microphoneDeviceId?: string;
  width?: number;
  height?: number;
  frameRate?: number;
  echoCancellation?: boolean;
  noiseSuppression?: boolean;
  autoGainControl?: boolean;
}

export interface CaptureCapabilities {
  mediaDevices: boolean;
  mediaRecorder: boolean;
  canvasCapture: boolean;
  displayCapture: boolean;
  audioContext: boolean;
  supportedMimeTypes: string[];
}

export interface CaptureDevice {
  deviceId: string;
  label: string;
  kind: MediaDeviceKind;
  groupId?: string;
}

export interface CaptureStreams {
  cameraStream?: MediaStream;
  microphoneStream?: MediaStream;
  screenStream?: MediaStream;
}

export type CaptureAudioSourceKey = 'microphone' | 'system' | 'project';

export interface CaptureAudioSourceMeter {
  id: string;
  key: CaptureAudioSourceKey;
  label: string;
  trackCount: number;
  analyser: AnalyserNode;
  readRms: () => number;
  readPeak: () => number;
}

export interface CaptureAudioMix {
  stream: MediaStream;
  context: AudioContext;
  analyser?: AnalyserNode;
  sources: CaptureAudioSourceMeter[];
  readRms: () => number;
  readPeak: () => number;
  close: () => Promise<void>;
}

export const DEFAULT_RECORDER_MIME_TYPES = [
  'video/webm;codecs=vp9,opus',
  'video/webm;codecs=vp8,opus',
  'video/webm',
  'video/mp4;codecs=avc1.42E01E,mp4a.40.2',
  'video/mp4',
] as const;

export const getCaptureCapabilities = (): CaptureCapabilities => {
  const mediaDevices = typeof navigator !== 'undefined' && Boolean(navigator.mediaDevices);
  const mediaRecorder = typeof MediaRecorder !== 'undefined';
  const canvasCapture = typeof HTMLCanvasElement !== 'undefined' && 'captureStream' in HTMLCanvasElement.prototype;
  const displayCapture = mediaDevices && typeof navigator.mediaDevices.getDisplayMedia === 'function';
  const audioContext = typeof AudioContext !== 'undefined' || typeof webkitAudioContext !== 'undefined';
  const supportedMimeTypes = mediaRecorder
    ? DEFAULT_RECORDER_MIME_TYPES.filter((mimeType) => MediaRecorder.isTypeSupported(mimeType))
    : [];
  return { mediaDevices, mediaRecorder, canvasCapture, displayCapture, audioContext, supportedMimeTypes };
};

export const chooseRecorderMimeType = (candidates: readonly string[] = DEFAULT_RECORDER_MIME_TYPES): string | undefined => {
  if (typeof MediaRecorder === 'undefined') return undefined;
  return candidates.find((candidate) => MediaRecorder.isTypeSupported(candidate));
};

export const enumerateCaptureDevices = async (): Promise<CaptureDevice[]> => {
  if (typeof navigator === 'undefined' || !navigator.mediaDevices?.enumerateDevices) return [];
  const devices = await navigator.mediaDevices.enumerateDevices();
  return devices
    .filter((device) => device.kind === 'videoinput' || device.kind === 'audioinput')
    .map((device, index) => ({
      deviceId: device.deviceId,
      label: device.label || `${device.kind === 'videoinput' ? 'Cámara' : 'Micrófono'} ${index + 1}`,
      kind: device.kind,
      groupId: device.groupId,
    }));
};

const cameraConstraints = (request: CaptureRequest): MediaTrackConstraints => ({
  deviceId: request.cameraDeviceId ? { exact: request.cameraDeviceId } : undefined,
  width: request.width ? { ideal: request.width } : undefined,
  height: request.height ? { ideal: request.height } : undefined,
  frameRate: request.frameRate ? { ideal: request.frameRate, max: request.frameRate } : undefined,
});

const microphoneConstraints = (request: CaptureRequest): MediaTrackConstraints => ({
  deviceId: request.microphoneDeviceId ? { exact: request.microphoneDeviceId } : undefined,
  echoCancellation: request.echoCancellation ?? true,
  noiseSuppression: request.noiseSuppression ?? true,
  autoGainControl: request.autoGainControl ?? true,
});

export const captureErrorMessage = (error: unknown): string => {
  if (typeof DOMException !== 'undefined' && error instanceof DOMException) {
    if (error.name === 'NotAllowedError' || error.name === 'PermissionDeniedError') return 'El navegador rechazó el permiso. La captura sólo comienza tras una acción explícita y no se guardó ningún archivo.';
    if (error.name === 'NotFoundError') return 'No se encontró el dispositivo solicitado.';
    if (error.name === 'NotReadableError' || error.name === 'TrackStartError') return 'El dispositivo está ocupado o no puede leerse en este momento.';
    if (error.name === 'OverconstrainedError') return 'La resolución o el dispositivo no está disponible; prueba una calidad menor.';
    if (error.name === 'AbortError') return 'La captura fue cancelada por el navegador.';
  }
  return error instanceof Error ? error.message : 'No se pudo iniciar la captura local.';
};

export const requestCaptureStreams = async (request: CaptureRequest): Promise<CaptureStreams> => {
  const capabilities = getCaptureCapabilities();
  if (!capabilities.mediaDevices) throw new Error('Este navegador no expone dispositivos multimedia locales.');
  if (!request.camera && !request.microphone && !request.screen) throw new Error('Selecciona al menos una fuente autorizada.');

  const streams: CaptureStreams = {};
  try {
    if (request.screen) {
      if (!capabilities.displayCapture) throw new Error('Este navegador no permite compartir pantalla, ventana o pestaña.');
      streams.screenStream = await navigator.mediaDevices.getDisplayMedia({
        video: { frameRate: request.frameRate ? { ideal: request.frameRate, max: request.frameRate } : undefined },
        audio: request.systemAudio,
      });
    }
    if (request.camera || request.microphone) {
      const userStream = await navigator.mediaDevices.getUserMedia({
        video: request.camera ? cameraConstraints(request) : false,
        audio: request.microphone ? microphoneConstraints(request) : false,
      });
      if (request.camera) streams.cameraStream = userStream;
      else streams.microphoneStream = userStream;
    }
    return streams;
  } catch (error) {
    stopCaptureStreams(streams);
    throw new Error(captureErrorMessage(error));
  }
};

export const stopCaptureStreams = (streams: CaptureStreams): void => {
  const uniqueStreams = new Set([streams.cameraStream, streams.microphoneStream, streams.screenStream].filter(Boolean));
  uniqueStreams.forEach((stream) => stream?.getTracks().forEach((track) => track.stop()));
};

export const captureStreamTrackCount = (streams: CaptureStreams): { video: number; audio: number } => {
  const tracks = [...new Set([streams.cameraStream, streams.microphoneStream, streams.screenStream].filter(Boolean).flatMap((stream) => stream?.getTracks() ?? []))];
  return { video: tracks.filter((track) => track.kind === 'video').length, audio: tracks.filter((track) => track.kind === 'audio').length };
};

const getAudioContextConstructor = (): typeof AudioContext | undefined => {
  if (typeof AudioContext !== 'undefined') return AudioContext;
  if (typeof webkitAudioContext !== 'undefined') return webkitAudioContext;
  return undefined;
};

export const createAudioMix = async (streams: CaptureStreams, mediaElements: HTMLMediaElement[] = []): Promise<CaptureAudioMix | null> => {
  const audioInputs: Array<{ id: string; key: CaptureAudioSourceKey; label: string; stream: MediaStream }> = [];
  const seenStreams = new Set<MediaStream>();
  const addStream = (id: string, key: CaptureAudioSourceKey, label: string, stream?: MediaStream) => {
    if (!stream || seenStreams.has(stream)) return;
    const audioTracks = stream.getAudioTracks();
    if (!audioTracks.length) return;
    seenStreams.add(stream);
    audioInputs.push({ id, key, label, stream: new MediaStream(audioTracks) });
  };
  addStream('system', 'system', 'Audio de pantalla', streams.screenStream);
  addStream('microphone', 'microphone', 'Micrófono', streams.microphoneStream);
  addStream('camera-microphone', 'microphone', 'Micrófono', streams.cameraStream);
  const Constructor = getAudioContextConstructor();
  if ((!audioInputs.length && !mediaElements.length) || !Constructor) return null;
  const context = new Constructor();
  await context.resume().catch(() => undefined);
  const destination = context.createMediaStreamDestination();
  const analyser = context.createAnalyser();
  analyser.fftSize = 256;
  const sources: CaptureAudioSourceMeter[] = [];
  for (const input of audioInputs) {
    const source = context.createMediaStreamSource(input.stream);
    const gain = context.createGain();
    gain.gain.value = 1;
    const sourceAnalyser = context.createAnalyser();
    sourceAnalyser.fftSize = 256;
    source.connect(gain).connect(sourceAnalyser).connect(analyser);
    sources.push({ id: input.id, key: input.key, label: input.label, trackCount: input.stream.getAudioTracks().length, analyser: sourceAnalyser, readRms: () => readAudioRms(sourceAnalyser), readPeak: () => readAudioPeak(sourceAnalyser) });
  }
  for (const [index, mediaElement] of mediaElements.entries()) {
    try {
      const source = context.createMediaElementSource(mediaElement);
      const gain = context.createGain();
      gain.gain.value = 1;
      const sourceAnalyser = context.createAnalyser();
      sourceAnalyser.fftSize = 256;
      source.connect(gain).connect(sourceAnalyser).connect(analyser);
      sources.push({ id: `project-${index + 1}`, key: 'project', label: 'Audio del proyecto', trackCount: 1, analyser: sourceAnalyser, readRms: () => readAudioRms(sourceAnalyser), readPeak: () => readAudioPeak(sourceAnalyser) });
    } catch {
      // A media element can already belong to another AudioContext; the capture remains valid without it.
    }
  }
  // Deliberately connect only to the recording destination. This prevents
  // microphone/system-audio feedback through the local speakers.
  analyser.connect(destination);
  return {
    stream: destination.stream,
    context,
    analyser,
    sources,
    readRms: () => readAudioRms(analyser),
    readPeak: () => readAudioPeak(analyser),
    close: async () => {
      await context.close().catch(() => undefined);
    },
  };
};

export interface AudioMeterReading {
  rms: number;
  peak: number;
}

export const readAudioMetrics = (analyser?: AnalyserNode): AudioMeterReading => {
  if (!analyser) return { rms: 0, peak: 0 };
  const values = new Float32Array(analyser.fftSize);
  if (typeof analyser.getFloatTimeDomainData === 'function') analyser.getFloatTimeDomainData(values);
  else {
    const bytes = new Uint8Array(analyser.fftSize);
    analyser.getByteTimeDomainData(bytes);
    for (let index = 0; index < bytes.length; index += 1) values[index] = (bytes[index] - 128) / 128;
  }
  let sum = 0;
  let peak = 0;
  for (const value of values) {
    const magnitude = Math.abs(Number.isFinite(value) ? value : 0);
    sum += magnitude * magnitude;
    peak = Math.max(peak, magnitude);
  }
  return { rms: Math.sqrt(sum / values.length), peak };
};

export const readAudioRms = (analyser?: AnalyserNode): number => readAudioMetrics(analyser).rms;

export const readAudioPeak = (analyser?: AnalyserNode): number => readAudioMetrics(analyser).peak;

export const linearToDecibels = (value: number): number => value > 0 ? 20 * Math.log10(value) : Number.NEGATIVE_INFINITY;

export const audioLevelIsSilent = (rms: number, threshold = 0.002): boolean => !Number.isFinite(rms) || rms < threshold;

export const getCaptureAudioTrackState = (mix?: CaptureAudioMix | null): { count: number; enabled: boolean; live: boolean } => {
  const tracks = mix?.stream.getAudioTracks() ?? [];
  return { count: tracks.length, enabled: tracks.some((track) => track.enabled), live: tracks.some((track) => track.readyState === 'live') };
};

export const sha256Blob = async (blob: Blob): Promise<string | undefined> => {
  if (typeof crypto === 'undefined' || !crypto.subtle) return undefined;
  const hash = await crypto.subtle.digest('SHA-256', await blob.arrayBuffer());
  return Array.from(new Uint8Array(hash), (value) => value.toString(16).padStart(2, '0')).join('');
};

declare global {
  // Safari exposes the prefixed constructor while Chromium/Edge expose AudioContext.
  var webkitAudioContext: typeof AudioContext | undefined;
}
