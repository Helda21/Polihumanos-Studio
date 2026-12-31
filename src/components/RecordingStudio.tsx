import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, Camera, CheckCircle2, Circle, Copy, Download, Eye, EyeOff, FileText, Film, Gauge, Layers3, Lock, Maximize2, Mic2, Pause, Play, RefreshCw, RotateCcw, Save, ScreenShare, Search, Settings2, ShieldCheck, Square, Trash2, Unlock, Upload, Video, X } from 'lucide-react';
import type { CaptureAudioMix, CaptureAudioSourceKey, CaptureMachineState, CaptureStreams, CaptureState, CaptureDevice } from '../lib/captureEngine';
import { audioLevelIsSilent, captureErrorMessage, chooseRecorderMimeType, createAudioMix, enumerateCaptureDevices, getCaptureAudioTrackState, getCaptureCapabilities, linearToDecibels, requestCaptureStreams, sha256Blob, stopCaptureStreams, transitionCaptureState } from '../lib/captureEngine';
import { RECORDING_TEMPLATES, clampLayerValue, recordingCanvasSize, recordingLayerFrame, recordingPresetState, templateToPreset, type RecordingLayer } from '../lib/recordingComposition';
import { getMediaBlob, mediaReference, mediaStorageKey, putMediaBlob, resolveMediaSource } from '../lib/mediaStorage';
import { createMediaJob, fetchMediaArtifact, inspectMediaBlob, waitForMediaJob } from '../lib/mediaProcessing';
import { makeId } from '../lib/id';
import { useStudioStore } from '../store/useStudioStore';
import type { MediaAsset, RecordingAspect, RecordingCameraFit, RecordingCameraShape, RecordingScenePreset, TeleprompterScript } from '../types/project';

const QUALITY_PRESETS = [
  { id: '720p', label: '720p', width: 1280, height: 720 },
  { id: '1080p', label: '1080p', width: 1920, height: 1080 },
  { id: '1440p', label: '1440p', width: 2560, height: 1440 },
  { id: '4k', label: '4K', width: 3840, height: 2160 },
] as const;

type QualityId = typeof QUALITY_PRESETS[number]['id'];

interface ActiveCapture {
  streams: CaptureStreams;
  canvasStream?: MediaStream;
  recordedStream?: MediaStream;
  audioMix?: CaptureAudioMix | null;
  recorder?: MediaRecorder;
  chunks: Blob[];
  animationFrame?: number;
  timer?: number;
  levelTimer?: number;
  startedAt: number;
  pauseStartedAt?: number;
  pausedMilliseconds: number;
  cancelRequested: boolean;
  audioPeak: number;
  audioRms: number;
  audioSourceRms: Record<string, number>;
  audioMeterSamples: number;
  audioWarningShown?: boolean;
  recorderAudioTrackCount?: number;
  screenEndHandler?: () => void;
  projectAudioElements?: HTMLAudioElement[];
  projectAudioReleases?: Array<() => void>;
  diagnosticTimer?: number;
  videoFrameCallbacks?: Map<CaptureSourceKey, { element: HTMLVideoElement; callbackId: number }>;
  trackListeners?: Array<{ track: MediaStreamTrack; event: 'ended' | 'mute' | 'unmute'; listener: () => void }>;
  frameCounts: Partial<Record<CaptureSourceKey, number>>;
  lastFrameUiUpdate: number;
  disposed?: boolean;
}

type CaptureSourceKey = 'screen' | 'camera' | 'microphone';
type SourcePermission = 'not-requested' | 'granted' | 'denied';
type AudioMeterUi = { key: CaptureAudioSourceKey | 'mix'; label: string; rms: number; peak: number };
type CameraDragMode = 'move' | 'resize';
interface CameraDragState {
  mode: CameraDragMode;
  pointerId: number;
  startX: number;
  startY: number;
  startLayer: RecordingLayer;
  startFrame: { x: number; y: number; width: number; height: number };
}

const AUDIO_SILENCE_THRESHOLD = 0.002;

interface SourceDiagnostic {
  label: string;
  configured: boolean;
  permission: SourcePermission;
  active: boolean;
  deviceId?: string;
  trackState: MediaStreamTrackState | 'missing';
  enabled?: boolean;
  muted: boolean;
  requestedFps?: number;
  observedFps?: number;
  trackWidth?: number;
  trackHeight?: number;
  elementWidth?: number;
  elementHeight?: number;
  readyState?: number;
  paused?: boolean;
  frames: number;
  error?: string;
}

type SourceDiagnostics = Record<CaptureSourceKey, SourceDiagnostic>;

const createInitialSourceDiagnostics = (): SourceDiagnostics => ({
  screen: { label: 'Pantalla', configured: true, permission: 'not-requested', active: false, trackState: 'missing', muted: false, requestedFps: 30, frames: 0 },
  camera: { label: 'Cámara', configured: true, permission: 'not-requested', active: false, trackState: 'missing', muted: false, requestedFps: 30, frames: 0 },
  microphone: { label: 'Micrófono', configured: true, permission: 'not-requested', active: false, trackState: 'missing', muted: false, frames: 0 },
});

const now = () => new Date().toISOString();
const formatClock = (seconds: number): string => `${Math.floor(seconds / 60).toString().padStart(2, '0')}:${Math.floor(seconds % 60).toString().padStart(2, '0')}`;
const formatBytes = (bytes: number): string => bytes < 1024 * 1024 ? `${Math.round(bytes / 1024)} KB` : `${(bytes / (1024 * 1024)).toFixed(1)} MB`;

const drawVideoFrame = (context: CanvasRenderingContext2D, video: HTMLVideoElement, x: number, y: number, width: number, height: number, fit: RecordingCameraFit = 'cover', zoom = 1, cropX = 0, cropY = 0) => {
  if (video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA || !video.videoWidth || !video.videoHeight) return;
  const safeZoom = Math.max(1, zoom);
  if (fit === 'contain') {
    const ratio = Math.min(width / video.videoWidth, height / video.videoHeight) * safeZoom;
    const drawWidth = video.videoWidth * ratio;
    const drawHeight = video.videoHeight * ratio;
    const cropOffsetX = Math.max(0, drawWidth - width) / 2 * clampLayerValue(cropX, -1, 1);
    const cropOffsetY = Math.max(0, drawHeight - height) / 2 * clampLayerValue(cropY, -1, 1);
    context.drawImage(video, x + (width - drawWidth) / 2 - cropOffsetX, y + (height - drawHeight) / 2 - cropOffsetY, drawWidth, drawHeight);
    return;
  }
  const ratio = Math.max(width / video.videoWidth, height / video.videoHeight) * safeZoom;
  const sourceWidth = width / ratio;
  const sourceHeight = height / ratio;
  const maxSourceX = Math.max(0, video.videoWidth - sourceWidth);
  const maxSourceY = Math.max(0, video.videoHeight - sourceHeight);
  const sourceX = maxSourceX / 2 + clampLayerValue(cropX, -1, 1) * maxSourceX / 2;
  const sourceY = maxSourceY / 2 + clampLayerValue(cropY, -1, 1) * maxSourceY / 2;
  context.drawImage(video, sourceX, sourceY, sourceWidth, sourceHeight, x, y, width, height);
};

const drawCover = (context: CanvasRenderingContext2D, video: HTMLVideoElement, x: number, y: number, width: number, height: number) => drawVideoFrame(context, video, x, y, width, height, 'cover');

const drawPoliBadge = (context: CanvasRenderingContext2D, x: number, y: number, scale: number, opacity: number) => {
  context.save();
  context.globalAlpha = opacity;
  context.translate(x, y);
  context.scale(scale, scale);
  context.shadowColor = 'rgba(0,0,0,.35)';
  context.shadowBlur = 24;
  context.fillStyle = '#f5b616';
  context.beginPath(); context.arc(0, -72, 12, 0, Math.PI * 2); context.fill();
  context.shadowBlur = 0;
  context.fillStyle = '#eaf1f5';
  context.strokeStyle = '#0d2540';
  context.lineWidth = 7;
  context.beginPath(); context.arc(0, 0, 62, 0, Math.PI * 2); context.fill(); context.stroke();
  context.fillStyle = '#0b2038';
  context.beginPath(); context.roundRect(-48, -28, 96, 56, 20); context.fill();
  context.fillStyle = '#f8fafc';
  context.beginPath(); context.roundRect(-28, -12, 10, 22, 5); context.roundRect(18, -12, 10, 22, 5); context.fill();
  context.strokeStyle = '#f8fafc'; context.lineWidth = 4;
  context.beginPath(); context.arc(0, 5, 20, .2, Math.PI - .2); context.stroke();
  context.fillStyle = '#0e6bce'; context.beginPath(); context.arc(-69, 0, 12, 0, Math.PI * 2); context.arc(69, 0, 12, 0, Math.PI * 2); context.fill();
  context.fillStyle = '#0d2540'; context.font = '700 20px Arial'; context.textAlign = 'center'; context.fillText('POLI', 0, 102);
  context.restore();
};

const drawTitle = (context: CanvasRenderingContext2D, x: number, y: number, text: string, scale: number, opacity: number) => {
  context.save();
  context.globalAlpha = opacity;
  context.font = `700 ${Math.max(18, 30 * scale)}px Arial`;
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  const width = Math.min(context.canvas.width * .72, context.measureText(text).width + 64);
  context.fillStyle = 'rgba(5,18,34,.88)';
  context.beginPath(); context.roundRect(x - width / 2, y - 25 * scale, width, 50 * scale, 16 * scale); context.fill();
  context.fillStyle = '#f8fafc';
  context.fillText(text, x, y + 1);
  context.restore();
};

const drawRoundedClip = (context: CanvasRenderingContext2D, shape: RecordingCameraShape, x: number, y: number, width: number, height: number) => {
  context.beginPath();
  if (shape === 'circle') context.arc(x + width / 2, y + height / 2, Math.min(width, height) / 2, 0, Math.PI * 2);
  else if (shape === 'square') context.roundRect(x, y, Math.min(width, height), Math.min(width, height), 18);
  else context.roundRect(x, y, width, height, shape === 'rounded' ? 24 : 2);
  context.clip();
};

const videoHasFrame = (video: HTMLVideoElement | null): video is HTMLVideoElement => Boolean(video && video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA && video.videoWidth > 0 && video.videoHeight > 0);

const drawSourcePlaceholder = (context: CanvasRenderingContext2D, kind: 'screen' | 'camera', shape: RecordingCameraShape, x: number, y: number, width: number, height: number) => {
  context.save();
  if (kind === 'camera') drawRoundedClip(context, shape, x, y, width, height);
  context.fillStyle = kind === 'screen' ? 'rgba(7,17,31,.94)' : 'rgba(10,31,51,.94)';
  context.fillRect(x, y, width, height);
  context.restore();
  context.save();
  context.strokeStyle = 'rgba(245,182,22,.72)';
  context.lineWidth = Math.max(2, width / 420);
  if (kind === 'camera' && shape === 'circle') {
    context.beginPath(); context.arc(x + width / 2, y + height / 2, Math.min(width, height) / 2, 0, Math.PI * 2); context.stroke();
  } else context.strokeRect(x, y, width, height);
  context.fillStyle = '#f8fafc';
  context.font = `700 ${Math.max(14, Math.min(34, width * .035))}px Arial`;
  context.textAlign = 'center'; context.textBaseline = 'middle';
  context.fillText(kind === 'screen' ? 'Pantalla pendiente' : 'Cámara pendiente', x + width / 2, y + height / 2 - 12);
  context.fillStyle = 'rgba(248,250,252,.72)';
  context.font = `${Math.max(11, Math.min(18, width * .018))}px Arial`;
  context.fillText('Pulsa «Probar fuentes» para activarla', x + width / 2, y + height / 2 + 20);
  context.restore();
};

export function RecordingStudio() {
  const { projects, currentProjectId, selectedSceneId, setView, showNotice, addMediaAsset, addMediaLayer, updateProject } = useStudioStore();
  const project = projects.find((item) => item.id === currentProjectId) ?? projects[0];
  const [machine, setMachine] = useState<CaptureMachineState>({ state: 'idle' });
  const [devices, setDevices] = useState<CaptureDevice[]>([]);
  const [cameraEnabled, setCameraEnabled] = useState(true);
  const [screenEnabled, setScreenEnabled] = useState(true);
  const [microphoneEnabled, setMicrophoneEnabled] = useState(true);
  const [systemAudio, setSystemAudio] = useState(true);
  const [includeProjectAudio, setIncludeProjectAudio] = useState(false);
  const [audioOnlyConfirmed, setAudioOnlyConfirmed] = useState(false);
  const [cameraDeviceId, setCameraDeviceId] = useState('');
  const [microphoneDeviceId, setMicrophoneDeviceId] = useState('');
  const [qualityId, setQualityId] = useState<QualityId>('1080p');
  const [aspectId, setAspectId] = useState<RecordingAspect>('horizontal');
  const [frameRate, setFrameRate] = useState(30);
  const [mirrorCamera, setMirrorCamera] = useState(true);
  const [actualMetrics, setActualMetrics] = useState<{ width?: number; height?: number; fps?: number }>({});
  const [sourceDiagnostics, setSourceDiagnostics] = useState<SourceDiagnostics>(createInitialSourceDiagnostics);
  const [compositionReady, setCompositionReady] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [audioLevel, setAudioLevel] = useState(0);
  const [audioMeters, setAudioMeters] = useState<AudioMeterUi[]>([]);
  const [audioContextState, setAudioContextState] = useState<string>('sin AudioContext');
  const [audioTrackState, setAudioTrackState] = useState<{ count: number; enabled: boolean; live: boolean }>({ count: 0, enabled: false, live: false });
  const [audioWarning, setAudioWarning] = useState<string | null>(null);
  const [diagnostic, setDiagnostic] = useState('Listo. Ningún permiso se solicita hasta pulsar una acción de captura.');
  const [activePresetId, setActivePresetId] = useState('builtin-tutorial');
  const [layers, setLayers] = useState<RecordingLayer[]>(() => recordingPresetState(templateToPreset(RECORDING_TEMPLATES[1], 'builtin-tutorial')).layers);
  const [selectedLayerId, setSelectedLayerId] = useState('camera');
  const [selectedRecordingId, setSelectedRecordingId] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [teleprompterScriptId, setTeleprompterScriptId] = useState('');
  const [teleprompterText, setTeleprompterText] = useState('Hola. Este texto se puede leer mientras grabas y no se incorpora al vídeo salvo que compartas su ventana.');
  const [teleprompterName, setTeleprompterName] = useState('Guion de grabación');
  const [teleprompterClassification, setTeleprompterClassification] = useState<TeleprompterScript['classification']>('draft');
  const [teleprompterSearch, setTeleprompterSearch] = useState('');
  const [teleprompterPlaying, setTeleprompterPlaying] = useState(false);
  const [teleprompterSpeed, setTeleprompterSpeed] = useState(140);
  const [teleprompterFontSize, setTeleprompterFontSize] = useState(24);
  const [teleprompterLineHeight, setTeleprompterLineHeight] = useState(1.55);
  const [teleprompterMirror, setTeleprompterMirror] = useState(false);
  const [teleprompterOffset, setTeleprompterOffset] = useState(0);
  const [countdownSeconds, setCountdownSeconds] = useState(0);
  const [countdownRemaining, setCountdownRemaining] = useState(0);
  const [convertState, setConvertState] = useState<'idle' | 'converting' | 'done' | 'error'>('idle');
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [customBackground, setCustomBackground] = useState('#07111f');
  const cameraVideoRef = useRef<HTMLVideoElement>(null);
  const screenVideoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasWrapRef = useRef<HTMLDivElement>(null);
  const activeCaptureRef = useRef<ActiveCapture | null>(null);
  const drawFrameRef = useRef<() => void>(() => undefined);
  const cameraDragRef = useRef<CameraDragState | null>(null);
  const teleprompterInputRef = useRef<HTMLInputElement>(null);
  const previewReleaseRef = useRef<(() => void) | undefined>(undefined);

  const quality = QUALITY_PRESETS.find((item) => item.id === qualityId) ?? QUALITY_PRESETS[1];
  const canvasSize = useMemo(() => recordingCanvasSize(quality, aspectId), [aspectId, quality]);
  const recordingAssets = useMemo(() => (project?.mediaAssets ?? []).filter((asset) => asset.kind === 'video' && asset.recording), [project?.mediaAssets]);
  const cameraDevices = devices.filter((device) => device.kind === 'videoinput');
  const microphoneDevices = devices.filter((device) => device.kind === 'audioinput');
  const scripts = project?.teleprompterScripts ?? [];
  const visibleScripts = scripts.filter((script) => `${script.name} ${script.text}`.toLocaleLowerCase().includes(teleprompterSearch.toLocaleLowerCase()));
  const selectedLayer = layers.find((layer) => layer.id === selectedLayerId) ?? layers[0];
  const cameraLayer = layers.find((layer) => layer.kind === 'camera');
  const currentCaptureState: CaptureState = machine.state;
  const capabilities = useMemo(() => getCaptureCapabilities(), []);

  const dispatch = useCallback((event: Parameters<typeof transitionCaptureState>[1]) => {
    setMachine((current) => transitionCaptureState(current, event));
  }, []);

  const patchSourceDiagnostic = useCallback((key: CaptureSourceKey, patch: Partial<SourceDiagnostic>) => {
    setSourceDiagnostics((current) => ({ ...current, [key]: { ...current[key], ...patch } }));
  }, []);

  const refreshDevices = useCallback(async () => {
    try {
      const next = await enumerateCaptureDevices();
      setDevices(next);
      if (!cameraDeviceId) setCameraDeviceId(next.find((device) => device.kind === 'videoinput')?.deviceId ?? '');
      if (!microphoneDeviceId) setMicrophoneDeviceId(next.find((device) => device.kind === 'audioinput')?.deviceId ?? '');
      setDiagnostic(`${next.filter((device) => device.kind === 'videoinput').length} cámara(s) y ${next.filter((device) => device.kind === 'audioinput').length} micrófono(s) detectados.`);
    } catch (error) {
      setDiagnostic(captureErrorMessage(error));
    }
  }, [cameraDeviceId, microphoneDeviceId]);

  useEffect(() => { void refreshDevices(); }, [refreshDevices]);

  useEffect(() => {
    const selected = scripts.find((script) => script.id === teleprompterScriptId);
    if (selected) { setTeleprompterName(selected.name); setTeleprompterText(selected.text); setTeleprompterClassification(selected.classification); }
    else if (!teleprompterScriptId && scripts[0]) { setTeleprompterScriptId(scripts[0].id); }
  }, [scripts, teleprompterScriptId]);

  useEffect(() => {
    if (!teleprompterPlaying) return undefined;
    const timer = window.setInterval(() => setTeleprompterOffset((value) => value + Math.max(1, teleprompterSpeed / 110)), 100);
    return () => window.clearInterval(timer);
  }, [teleprompterPlaying, teleprompterSpeed]);

  useEffect(() => {
    if (!countdownRemaining) return undefined;
    const timer = window.setTimeout(() => {
      setCountdownRemaining((value) => Math.max(0, value - 1));
      if (countdownRemaining === 1) void startRecordingNow();
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [countdownRemaining]);

  useEffect(() => {
    drawFrameRef.current = () => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const context = canvas.getContext('2d');
      if (!context) return;
      const width = canvas.width || canvasSize.width;
      const height = canvas.height || canvasSize.height;
      context.clearRect(0, 0, width, height);
      context.fillStyle = customBackground;
      context.fillRect(0, 0, width, height);
      const screenVideo = screenVideoRef.current;
      const cameraVideo = cameraVideoRef.current;
      const visible = layers.filter((layer) => layer.visible).sort((a, b) => a.id === 'background' ? -1 : b.id === 'background' ? 1 : 0);
      for (const layer of visible) {
        if (layer.kind === 'background') continue;
        if (layer.kind === 'screen' && screenEnabled) {
          if (videoHasFrame(screenVideo)) drawCover(context, screenVideo, 0, 0, width, height);
          else drawSourcePlaceholder(context, 'screen', 'rectangle', 0, 0, width, height);
        }
        if (layer.kind === 'camera' && cameraEnabled) {
          const frame = recordingLayerFrame(layer, width, height);
          const { x, y, width: cameraWidth, height: cameraHeight } = frame;
          context.save();
          context.globalAlpha = layer.opacity;
          context.shadowColor = 'rgba(0,0,0,.48)'; context.shadowBlur = 28;
          context.translate(x + cameraWidth / 2, y + cameraHeight / 2);
          const drawWidth = layer.cameraShape === 'circle' || layer.cameraShape === 'square' ? Math.min(cameraWidth, cameraHeight) : cameraWidth;
          const drawHeight = layer.cameraShape === 'circle' || layer.cameraShape === 'square' ? Math.min(cameraWidth, cameraHeight) : cameraHeight;
          if (videoHasFrame(cameraVideo)) {
            if (mirrorCamera) context.scale(-1, 1);
            drawRoundedClip(context, layer.cameraShape ?? 'rounded', -drawWidth / 2, -drawHeight / 2, drawWidth, drawHeight);
            drawVideoFrame(context, cameraVideo, -drawWidth / 2, -drawHeight / 2, drawWidth, drawHeight, layer.fit ?? 'cover', layer.zoom ?? 1, layer.cropX ?? 0, layer.cropY ?? 0);
          } else drawSourcePlaceholder(context, 'camera', layer.cameraShape ?? 'rounded', -drawWidth / 2, -drawHeight / 2, drawWidth, drawHeight);
          context.restore();
          context.save(); context.strokeStyle = '#e7b928'; context.lineWidth = Math.max(3, width / 500); context.globalAlpha = layer.opacity;
          if (layer.cameraShape === 'circle') context.beginPath(), context.arc(x + cameraWidth / 2, y + cameraHeight / 2, Math.min(cameraWidth, cameraHeight) / 2, 0, Math.PI * 2), context.stroke();
          else context.strokeRect(x, y, cameraWidth, cameraHeight);
          context.restore();
        }
        if (layer.kind === 'poli') drawPoliBadge(context, width * layer.x / 100, height * layer.y / 100, Math.max(.45, layer.scale * Math.min(width, height) / 720), layer.opacity);
        if (layer.kind === 'title') drawTitle(context, width * layer.x / 100, height * layer.y / 100, layer.text ?? 'POLIHUMANOS STUDIO', layer.scale, layer.opacity);
      }
    };
  }, [cameraEnabled, canvasSize.height, canvasSize.width, customBackground, layers, mirrorCamera, screenEnabled]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.width = canvasSize.width;
    canvas.height = canvasSize.height;
    drawFrameRef.current();
  }, [canvasSize.height, canvasSize.width]);

  const refreshSourceDiagnostics = useCallback(() => {
    const active = activeCaptureRef.current;
    setSourceDiagnostics((current) => {
      const read = (key: CaptureSourceKey, stream: MediaStream | undefined, element?: HTMLVideoElement | null): Partial<SourceDiagnostic> => {
        const track = key === 'microphone' ? stream?.getAudioTracks()[0] : stream?.getVideoTracks()[0];
        const settings = track?.getSettings();
        return {
          configured: key === 'screen' ? screenEnabled : key === 'camera' ? cameraEnabled : microphoneEnabled,
          permission: stream ? 'granted' : current[key].permission,
          active: Boolean(track && track.readyState === 'live' && track.enabled && !track.muted),
          enabled: Boolean(track?.enabled),
          deviceId: settings?.deviceId,
          trackState: track?.readyState ?? 'missing',
          muted: Boolean(track?.muted),
          requestedFps: key === 'microphone' ? undefined : frameRate,
          observedFps: settings?.frameRate,
          trackWidth: settings?.width,
          trackHeight: settings?.height,
          elementWidth: element?.videoWidth,
          elementHeight: element?.videoHeight,
          readyState: element?.readyState,
          paused: element?.paused,
          frames: active?.frameCounts[key] ?? current[key].frames,
        };
      };
      return {
        screen: { ...current.screen, ...read('screen', active?.streams.screenStream, screenVideoRef.current) },
        camera: { ...current.camera, ...read('camera', active?.streams.cameraStream, cameraVideoRef.current) },
        microphone: { ...current.microphone, ...read('microphone', active?.streams.microphoneStream ?? active?.streams.cameraStream) },
      };
    });
  }, [cameraEnabled, frameRate, microphoneEnabled, screenEnabled]);

  const compositionHasFrames = useCallback((): boolean => {
    const active = activeCaptureRef.current;
    if (!active) return false;
    const videoReady = (element: HTMLVideoElement | null, stream: MediaStream | undefined) => {
      const track = stream?.getVideoTracks()[0];
      return Boolean(track && track.readyState === 'live' && !track.muted && element && element.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA && element.videoWidth > 0 && element.videoHeight > 0);
    };
    if (!screenEnabled && !cameraEnabled) return Boolean(audioOnlyConfirmed && (active.streams.microphoneStream ?? active.streams.cameraStream)?.getAudioTracks().length);
    return (!screenEnabled || videoReady(screenVideoRef.current, active.streams.screenStream)) && (!cameraEnabled || videoReady(cameraVideoRef.current, active.streams.cameraStream));
  }, [audioOnlyConfirmed, cameraEnabled, screenEnabled]);

  const waitForCompositionFrame = useCallback((timeoutMilliseconds = 2800): Promise<boolean> => new Promise((resolve) => {
    const startedAt = Date.now();
    const check = () => {
      drawFrameRef.current();
      if (compositionHasFrames()) {
        setCompositionReady(true);
        refreshSourceDiagnostics();
        resolve(true);
        return;
      }
      if (Date.now() - startedAt >= timeoutMilliseconds) {
        setCompositionReady(false);
        refreshSourceDiagnostics();
        resolve(false);
        return;
      }
      window.setTimeout(check, 60);
    };
    check();
  }), [compositionHasFrames, refreshSourceDiagnostics]);

  const startVideoFrameMonitor = (active: ActiveCapture, key: CaptureSourceKey, element: HTMLVideoElement) => {
    if (typeof element.requestVideoFrameCallback !== 'function') return;
    const schedule = () => {
      if (active.disposed) return;
      try {
        const callbackId = element.requestVideoFrameCallback(() => {
          if (active.disposed) return;
          active.frameCounts[key] = (active.frameCounts[key] ?? 0) + 1;
          if (Date.now() - active.lastFrameUiUpdate > 350) {
            active.lastFrameUiUpdate = Date.now();
            patchSourceDiagnostic(key, { frames: active.frameCounts[key] });
          }
          schedule();
        });
        active.videoFrameCallbacks?.set(key, { element, callbackId });
      } catch (error) {
        patchSourceDiagnostic(key, { error: captureErrorMessage(error) });
      }
    };
    schedule();
  };

  const registerTrackDiagnostics = (active: ActiveCapture, key: CaptureSourceKey, stream: MediaStream | undefined) => {
    if (!stream) return;
    const track = key === 'microphone' ? stream.getAudioTracks()[0] : stream.getVideoTracks()[0];
    if (!track) return;
    for (const event of ['ended', 'mute', 'unmute'] as const) {
      const listener = () => {
        const ended = track.readyState === 'ended';
        patchSourceDiagnostic(key, { active: !ended && track.enabled && !track.muted, enabled: track.enabled, trackState: track.readyState, muted: track.muted, error: ended ? `${key === 'screen' ? 'La pantalla compartida' : key === 'camera' ? 'La cámara' : 'El micrófono'} terminó.` : undefined });
        if (ended && key === 'screen' && active.recorder && active.recorder.state !== 'inactive') active.recorder.stop();
        if (ended && key === 'camera' && active.recorder && active.recorder.state !== 'inactive') active.recorder.stop();
      };
      track.addEventListener(event, listener);
      active.trackListeners?.push({ track, event, listener });
    }
  };

  const startRenderLoop = useCallback(() => {
    const render = () => {
      drawFrameRef.current();
      const active = activeCaptureRef.current;
      if (active) active.animationFrame = window.requestAnimationFrame(render);
    };
    render();
  }, []);

  const clearCapture = useCallback(async () => {
    const active = activeCaptureRef.current;
    if (!active) return;
    active.disposed = true;
    if (active.animationFrame) window.cancelAnimationFrame(active.animationFrame);
    if (active.timer) window.clearInterval(active.timer);
    if (active.levelTimer) window.clearInterval(active.levelTimer);
    if (active.diagnosticTimer) window.clearInterval(active.diagnosticTimer);
    active.videoFrameCallbacks?.forEach(({ element, callbackId }) => element.cancelVideoFrameCallback?.(callbackId));
    active.trackListeners?.forEach(({ track, event, listener }) => track.removeEventListener(event, listener));
    active.screenEndHandler && active.streams.screenStream?.getVideoTracks()[0]?.removeEventListener('ended', active.screenEndHandler);
    active.recorder = undefined;
    active.canvasStream?.getTracks().forEach((track) => track.stop());
    active.recordedStream?.getTracks().forEach((track) => track.stop());
    active.projectAudioElements?.forEach((element) => { element.pause(); element.removeAttribute('src'); element.load(); });
    active.projectAudioReleases?.forEach((release) => release());
    await active.audioMix?.close();
    stopCaptureStreams(active.streams);
    if (cameraVideoRef.current) { cameraVideoRef.current.onloadedmetadata = null; cameraVideoRef.current.onerror = null; cameraVideoRef.current.srcObject = null; }
    if (screenVideoRef.current) { screenVideoRef.current.onloadedmetadata = null; screenVideoRef.current.onerror = null; screenVideoRef.current.srcObject = null; }
    activeCaptureRef.current = null;
    setCompositionReady(false);
    setSourceDiagnostics((current) => ({
      screen: { ...current.screen, active: false, trackState: 'missing' },
      camera: { ...current.camera, active: false, trackState: 'missing' },
      microphone: { ...current.microphone, active: false, trackState: 'missing' },
    }));
    setAudioLevel(0);
    setAudioMeters([]);
    setAudioContextState('sin AudioContext');
    setAudioTrackState({ count: 0, enabled: false, live: false });
    setAudioWarning(null);
  }, []);

  const attachStream = async (element: HTMLVideoElement | null, stream: MediaStream | undefined, key?: CaptureSourceKey) => {
    if (!element || !stream) return;
    element.srcObject = stream;
    element.muted = true;
    if (key) {
      element.onloadedmetadata = () => patchSourceDiagnostic(key, { elementWidth: element.videoWidth, elementHeight: element.videoHeight, readyState: element.readyState, paused: element.paused, error: undefined });
      element.onerror = () => patchSourceDiagnostic(key, { error: 'El elemento de vídeo no pudo decodificar la fuente.' });
    }
    try {
      await element.play();
    } catch (error) {
      if (key) patchSourceDiagnostic(key, { error: `No se pudo reproducir la fuente: ${captureErrorMessage(error)}` });
    }
  };

  const startPreview = async (): Promise<boolean> => {
    if (machine.state === 'finalizing' || machine.state === 'processing') return false;
    if (!capabilities.mediaDevices) { dispatch({ type: 'ERROR', message: 'El navegador no tiene captura multimedia local.' }); return false; }
    if (activeCaptureRef.current) await clearCapture();
    dispatch({ type: 'REQUEST' });
    setDiagnostic('Solicitando sólo los permisos seleccionados…');
    let requestedStreams: CaptureStreams | undefined;
    try {
      requestedStreams = await requestCaptureStreams({ camera: cameraEnabled, microphone: microphoneEnabled, screen: screenEnabled, systemAudio, cameraDeviceId: cameraDeviceId || undefined, microphoneDeviceId: microphoneDeviceId || undefined, width: quality.width, height: quality.height, frameRate });
      const streams = requestedStreams;
      const canvas = canvasRef.current;
      if (!canvas || !capabilities.canvasCapture) throw new Error('Este navegador no permite capturar la composición en canvas.');
      canvas.width = canvasSize.width; canvas.height = canvasSize.height;
      await attachStream(cameraVideoRef.current, streams.cameraStream, 'camera');
      await attachStream(screenVideoRef.current, streams.screenStream, 'screen');
      const videoTrack = streams.cameraStream?.getVideoTracks()[0] ?? streams.screenStream?.getVideoTracks()[0];
      const settings = videoTrack?.getSettings();
      setActualMetrics({ width: settings?.width, height: settings?.height, fps: settings?.frameRate });
      const active: ActiveCapture = { streams, chunks: [], startedAt: 0, pausedMilliseconds: 0, cancelRequested: false, audioPeak: 0, audioRms: 0, audioSourceRms: {}, audioMeterSamples: 0, videoFrameCallbacks: new Map(), trackListeners: [], frameCounts: {}, lastFrameUiUpdate: 0 };
      active.screenEndHandler = () => {
        setDiagnostic('La pantalla compartida terminó desde el navegador. Se detendrá la grabación de forma segura.');
        if (active.recorder && active.recorder.state !== 'inactive') active.recorder.stop();
        else { dispatch({ type: 'ERROR', message: 'La pantalla compartida terminó.' }); void clearCapture(); }
      };
      streams.screenStream?.getVideoTracks()[0]?.addEventListener('ended', active.screenEndHandler);
      activeCaptureRef.current = active;
      registerTrackDiagnostics(active, 'screen', streams.screenStream);
      registerTrackDiagnostics(active, 'camera', streams.cameraStream);
      registerTrackDiagnostics(active, 'microphone', streams.microphoneStream ?? streams.cameraStream);
      if (screenVideoRef.current) startVideoFrameMonitor(active, 'screen', screenVideoRef.current);
      if (cameraVideoRef.current) startVideoFrameMonitor(active, 'camera', cameraVideoRef.current);
      active.diagnosticTimer = window.setInterval(refreshSourceDiagnostics, 500);
      refreshSourceDiagnostics();
      startRenderLoop();
      dispatch({ type: 'PREVIEW' });
      await refreshDevices();
      const ready = await waitForCompositionFrame();
      setDiagnostic(ready ? `Vista previa lista · canvas ${canvasSize.width}×${canvasSize.height} · fuente ${settings?.width ?? quality.width}×${settings?.height ?? quality.height} · ${Math.round(settings?.frameRate ?? frameRate)} fps observado.` : 'La vista previa no recibe fotogramas de una fuente habilitada. Revisa el diagnóstico antes de grabar.');
      return true;
    } catch (error) {
      if (requestedStreams) stopCaptureStreams(requestedStreams);
      setCompositionReady(false);
      const message = captureErrorMessage(error);
      if (/permiso|rechaz/i.test(message)) setSourceDiagnostics((current) => ({
        screen: screenEnabled ? { ...current.screen, permission: 'denied', active: false, error: message } : current.screen,
        camera: cameraEnabled ? { ...current.camera, permission: 'denied', active: false, error: message } : current.camera,
        microphone: microphoneEnabled ? { ...current.microphone, permission: 'denied', active: false, error: message } : current.microphone,
      }));
      dispatch({ type: 'ERROR', message });
      setDiagnostic(message);
      return false;
    }
  };

  const finishRecording = async () => {
    const active = activeCaptureRef.current;
    if (!active) return;
    const blob = new Blob(active.chunks, { type: active.recorder?.mimeType || 'video/webm' });
    if (active.cancelRequested) {
      await clearCapture();
      dispatch({ type: 'CANCEL' });
      setElapsed(0);
      setDiagnostic('Grabación cancelada. No se guardó ningún archivo.');
      return;
    }
    if (!blob.size) {
      await clearCapture();
      dispatch({ type: 'ERROR', message: 'La grabación terminó sin datos.' });
      setDiagnostic('La grabación terminó sin datos.');
      return;
    }
    dispatch({ type: 'FINALIZE' });
    dispatch({ type: 'PROCESS' });
    setDiagnostic('Procesando y verificando la grabación local…');
    const recordedAt = now();
    const id = makeId('recording');
    const filename = `${project?.name ?? 'polihumanos'}-${id}.webm`;
    const key = mediaStorageKey(project?.id ?? 'project', id);
    try {
      await putMediaBlob(key, blob, { name: filename, createdAt: recordedAt });
      const inspection = await inspectMediaBlob(blob, filename).catch(() => undefined);
      const hash = await sha256Blob(blob);
      const duration = Math.max(.1, elapsed || (Date.now() - active.startedAt) / 1000);
      const recordedAudioTrackCount = active.recordedStream?.getAudioTracks().length ?? 0;
      const fileAudio = inspection?.audioAnalysis;
      const audioRms = fileAudio?.rms ?? active.audioRms;
      const audioPeak = fileAudio?.peak ?? active.audioPeak;
      const audioSilent = recordedAudioTrackCount > 0 && (fileAudio?.silent ?? audioLevelIsSilent(audioRms));
      const audioRmsDb = typeof fileAudio?.rmsDb === 'number' && Number.isFinite(fileAudio.rmsDb) ? fileAudio.rmsDb : Number.isFinite(linearToDecibels(audioRms)) ? linearToDecibels(audioRms) : undefined;
      const audioPeakDb = typeof fileAudio?.peakDb === 'number' && Number.isFinite(fileAudio.peakDb) ? fileAudio.peakDb : Number.isFinite(linearToDecibels(audioPeak)) ? linearToDecibels(audioPeak) : undefined;
      const audioSourceRms: Record<string, number> = Object.fromEntries((['microphone', 'system', 'project'] as const).map((keyName) => [keyName, Math.max(0, ...((active.audioMix?.sources ?? []).filter((source) => source.key === keyName).map((source) => active.audioSourceRms[source.id] ?? 0))) ]));
      audioSourceRms.mix = audioRms;
      const asset: MediaAsset = {
        id, name: `Grabación · ${new Date(recordedAt).toLocaleString('es-CO')}`, kind: 'video', mimeType: blob.type || 'video/webm', storageKey: key, dataUrl: mediaReference(key), originalFileName: filename, sizeBytes: blob.size,
        containerFormat: inspection?.containerFormat ?? (blob.type.includes('mp4') ? 'mp4' : 'webm'), width: inspection?.width ?? canvasSize.width, height: inspection?.height ?? canvasSize.height, duration: inspection?.duration ?? duration, fps: inspection?.fps ?? frameRate, sha256: inspection?.sha256 ?? hash, hasAudio: inspection?.hasAudio ?? Boolean(recordedAudioTrackCount), importedAt: recordedAt, status: 'ready', processingState: 'completed',
        recording: { sessionId: id, recordedAt, composition: 'canvas-pip', screen: screenEnabled, camera: cameraEnabled, microphone: microphoneEnabled, systemAudio, width: inspection?.width ?? canvasSize.width, height: inspection?.height ?? canvasSize.height, fps: inspection?.fps ?? frameRate, codec: active.recorder?.mimeType, cameraShape: (layers.find((layer) => layer.kind === 'camera')?.cameraShape ?? 'rounded'), audioTrackCount: recordedAudioTrackCount, audioPeak, audioRms, audioRmsDb, audioPeakDb, audioNonSilentRatio: fileAudio?.nonSilentRatio, audioSilent, audioContextState: active.audioMix?.context.state, audioSourceRms },
      };
      addMediaAsset(asset);
      setSelectedRecordingId(asset.id);
      dispatch({ type: 'SAVED' });
      setDiagnostic(`Guardada en Media Vault · ${formatBytes(blob.size)} · SHA-256 ${hash?.slice(0, 12) ?? 'pendiente'}…${audioSilent ? ` Advertencia: pista de audio silenciosa (RMS ${Number.isFinite(fileAudio?.rmsDb) ? `${fileAudio?.rmsDb?.toFixed(1)} dB` : 'bajo'}).` : ` Audio verificado · RMS ${Number.isFinite(fileAudio?.rmsDb) ? `${fileAudio?.rmsDb?.toFixed(1)} dB` : `${Math.round(audioRms * 100)}%`}.`}`);
      showNotice('Grabación guardada en Media Vault y disponible para Hybrid Editor.');
    } catch (error) {
      dispatch({ type: 'ERROR', message: captureErrorMessage(error) });
      setDiagnostic(`No se pudo guardar la grabación: ${captureErrorMessage(error)}`);
    } finally {
      await clearCapture();
    }
  };

  const createProjectAudio = async (): Promise<{ elements: HTMLAudioElement[]; releases: Array<() => void> }> => {
    if (!project || typeof Audio === 'undefined') return { elements: [], releases: [] };
    const solo = project.audioTracks.filter((track) => track.solo && !track.muted);
    const tracks = project.audioTracks.filter((track) => !track.muted && (!solo.length || track.solo));
    const elements: HTMLAudioElement[] = [];
    const releases: Array<() => void> = [];
    for (const track of tracks) {
      const asset = track.assetId ? project.audioAssets.find((item) => item.id === track.assetId) : undefined;
      const source = track.source ?? asset?.dataUrl;
      if (!source) continue;
      try {
        const resolved = await resolveMediaSource(source);
        if (!resolved) continue;
        const audio = new Audio(resolved.url);
        audio.preload = 'auto';
        audio.volume = Math.max(0, Math.min(1, (track.volume ?? 1) * (project.audioMix?.masterVolume ?? 1)));
        audio.playbackRate = track.speed ?? 1;
        audio.currentTime = track.clipOffset ?? 0;
        elements.push(audio);
        releases.push(resolved.revoke);
      } catch {
        // A single unavailable track must not prevent screen/camera capture.
      }
    }
    return { elements, releases };
  };

  const startRecordingNow = async () => {
    if (machine.state === 'finalizing' || machine.state === 'processing') return;
    let active = activeCaptureRef.current;
    if (!active) {
      const ready = await startPreview();
      if (!ready) return;
      active = activeCaptureRef.current;
    }
    const canvas = canvasRef.current;
    if (!active || !canvas || typeof canvas.captureStream !== 'function' || typeof MediaRecorder === 'undefined') {
      dispatch({ type: 'ERROR', message: 'Este navegador no permite grabar la composición.' });
      return;
    }
    const audioOnly = !screenEnabled && !cameraEnabled && microphoneEnabled;
    if (audioOnly && !audioOnlyConfirmed) {
      dispatch({ type: 'ERROR', message: 'Confirma explícitamente que quieres grabar sólo audio.' });
      setDiagnostic('Activa la confirmación de grabación sólo de audio o habilita pantalla/cámara.');
      return;
    }
    const validComposition = await waitForCompositionFrame();
    if (!validComposition && !audioOnly) {
      dispatch({ type: 'ERROR', message: 'Una fuente de vídeo no está entregando fotogramas.' });
      setDiagnostic('No se inició REC: una fuente habilitada no entrega fotogramas. Revisa el diagnóstico.');
      return;
    }
    try {
      const projectAudio = includeProjectAudio ? await createProjectAudio() : { elements: [], releases: [] };
      active.projectAudioElements = projectAudio.elements;
      active.projectAudioReleases = projectAudio.releases;
      const microphoneStream = active.streams.microphoneStream ?? active.streams.cameraStream;
      const microphoneTrack = microphoneStream?.getAudioTracks()[0];
      if (microphoneEnabled && (!microphoneTrack || microphoneTrack.readyState !== 'live')) {
        setAudioWarning('Micrófono activado, pero su track no está disponible o no está en estado live.');
        throw new Error('El micrófono está activado, pero el track real no está disponible.');
      }
      active.audioMix = await createAudioMix(active.streams, active.projectAudioElements);
      if (microphoneEnabled && !active.audioMix) {
        setAudioWarning('Micrófono activado, pero no se pudo crear el AudioContext de mezcla.');
        throw new Error('No se pudo crear la mezcla de audio para el micrófono.');
      }
      if (active.audioMix) {
        setAudioContextState(active.audioMix.context.state);
        const destinationState = getCaptureAudioTrackState(active.audioMix);
        setAudioTrackState(destinationState);
        setAudioMeters([
          ...active.audioMix.sources.map((source) => ({ key: source.key, label: source.label, rms: 0, peak: 0 })),
          { key: 'mix' as const, label: 'Mezcla final', rms: 0, peak: 0 },
        ]);
        if (microphoneEnabled && !active.audioMix.sources.some((source) => source.key === 'microphone')) {
          setAudioWarning('Micrófono activado, pero no llegó ninguna pista al mezclador.');
          throw new Error('El track del micrófono no llegó al mezclador de audio.');
        }
        if (microphoneEnabled && (!destinationState.count || !destinationState.live)) {
          setAudioWarning('La mezcla no expone un track de audio live para MediaRecorder.');
          throw new Error('La mezcla de audio no produjo un track para MediaRecorder.');
        }
      }
      if (active.audioMix) await Promise.allSettled(active.projectAudioElements.map((element) => element.play()));
      active.canvasStream = canvas.captureStream(frameRate);
      active.recordedStream = new MediaStream([...active.canvasStream.getVideoTracks(), ...(active.audioMix?.stream.getAudioTracks() ?? [])]);
      active.recorderAudioTrackCount = active.recordedStream.getAudioTracks().length;
      const mixedTrackCount = active.audioMix?.stream.getAudioTracks().length ?? 0;
      if (active.recorderAudioTrackCount !== mixedTrackCount) throw new Error('MediaRecorder no recibió exactamente el track de mezcla esperado.');
      const mimeType = chooseRecorderMimeType();
      const recorder = mimeType ? new MediaRecorder(active.recordedStream, { mimeType }) : new MediaRecorder(active.recordedStream);
      active.recorder = recorder;
      active.chunks = [];
      active.startedAt = Date.now();
      recorder.ondataavailable = (event) => { if (event.data.size) active?.chunks.push(event.data); };
      recorder.onerror = () => { dispatch({ type: 'ERROR', message: 'El grabador del navegador produjo un error.' }); setDiagnostic('El grabador del navegador produjo un error.'); };
      recorder.onstop = () => { void finishRecording(); };
      recorder.start(1000);
      active.timer = window.setInterval(() => {
        if (!active || !active.startedAt || active.recorder?.state === 'paused') return;
        setElapsed(Math.max(0, (Date.now() - active.startedAt - active.pausedMilliseconds) / 1000));
      }, 250);
      active.levelTimer = window.setInterval(() => {
        if (!active || !active.audioMix) return;
        const mixRms = active.audioMix.readRms();
        const mixPeak = active.audioMix.readPeak();
        active.audioMeterSamples += 1;
        active.audioRms = Math.max(active.audioRms, mixRms);
        active.audioPeak = Math.max(active.audioPeak, mixPeak);
        const meters = active.audioMix.sources.map((source) => {
          const rms = source.readRms();
          const peak = source.readPeak();
          active.audioSourceRms[source.id] = Math.max(active.audioSourceRms[source.id] ?? 0, rms);
          return { key: source.key, label: source.label, rms, peak };
        });
        setAudioLevel(mixRms);
        setAudioContextState(active.audioMix.context.state);
        setAudioTrackState(getCaptureAudioTrackState(active.audioMix));
        setAudioMeters([...meters, { key: 'mix' as const, label: 'Mezcla final', rms: mixRms, peak: mixPeak }]);
        const micSourceRms = Math.max(0, ...meters.filter((meter) => meter.key === 'microphone').map((meter) => meter.rms));
        const micTrack = (active.streams.microphoneStream ?? active.streams.cameraStream)?.getAudioTracks()[0];
        const warning = microphoneEnabled && (!micTrack || micTrack.readyState !== 'live' || micTrack.muted)
          ? 'Micrófono activado, pero el track está detenido o muted.'
          : microphoneEnabled && active.audioMeterSamples >= 5 && audioLevelIsSilent(micSourceRms)
            ? 'Micrófono activado, pero no produce señal medible. Habla cerca del micrófono o revisa el dispositivo seleccionado.'
            : systemAudio && screenEnabled && !meters.some((meter) => meter.key === 'system')
              ? 'La pantalla no entregó una pista de audio del sistema; el navegador puede no ofrecerla para esta superficie.'
              : null;
        setAudioWarning(warning);
      }, 200);
      dispatch({ type: 'RECORD' });
      setDiagnostic(`Grabando ${mimeType ?? 'formato nativo'} · canvas ${canvasSize.width}×${canvasSize.height} · ${frameRate} fps.`);
    } catch (error) {
      await clearCapture();
      dispatch({ type: 'ERROR', message: captureErrorMessage(error) });
      setDiagnostic(captureErrorMessage(error));
    }
  };

  const startRecording = () => {
    if (countdownSeconds > 0) { setCountdownRemaining(countdownSeconds); return; }
    void startRecordingNow();
  };

  const pauseRecording = () => {
    const active = activeCaptureRef.current;
    if (!active?.recorder || active.recorder.state !== 'recording') return;
    active.pauseStartedAt = Date.now(); active.recorder.pause(); active.projectAudioElements?.forEach((element) => element.pause()); dispatch({ type: 'PAUSE' }); setDiagnostic('Grabación en pausa.');
  };

  const resumeRecording = () => {
    const active = activeCaptureRef.current;
    if (!active?.recorder || active.recorder.state !== 'paused') return;
    if (active.pauseStartedAt) active.pausedMilliseconds += Date.now() - active.pauseStartedAt;
    active.pauseStartedAt = undefined; active.recorder.resume(); void Promise.allSettled(active.projectAudioElements?.map((element) => element.play()) ?? []); dispatch({ type: 'RESUME' }); setDiagnostic('Grabación reanudada.');
  };

  const stopRecording = () => {
    const active = activeCaptureRef.current;
    if (!active?.recorder || active.recorder.state === 'inactive') return;
    dispatch({ type: 'FINALIZE' }); active.recorder.stop(); setDiagnostic('Deteniendo y finalizando…');
  };

  const cancelRecording = () => {
    const active = activeCaptureRef.current;
    if (!active) { dispatch({ type: 'CANCEL' }); return; }
    active.cancelRequested = true;
    if (active.recorder && active.recorder.state !== 'inactive') active.recorder.stop();
    else void clearCapture().then(() => dispatch({ type: 'CANCEL' }));
  };

  const stopPreview = () => { void clearCapture(); dispatch({ type: 'CANCEL' }); setDiagnostic('Vista previa detenida.'); setElapsed(0); };

  const restartCaptureSource = async (key: CaptureSourceKey) => {
    if (machine.state === 'recording' || machine.state === 'paused' || machine.state === 'finalizing' || machine.state === 'processing') return;
    await clearCapture();
    patchSourceDiagnostic(key, { permission: 'not-requested', active: false, trackState: 'missing', frames: 0, error: undefined });
    setDiagnostic(`Reiniciando ${key === 'screen' ? 'la pantalla' : key === 'camera' ? 'la cámara' : 'el micrófono'}…`);
    await startPreview();
  };

  const updateLayer = (id: string, patch: Partial<RecordingLayer>) => setLayers((current) => current.map((layer) => {
    if (layer.id !== id) return layer;
    const next = { ...layer, ...patch };
    return { ...next, x: clampLayerValue(next.x, 0, 100), y: clampLayerValue(next.y, 0, 100), scale: clampLayerValue(next.scale, .1, 2), opacity: clampLayerValue(next.opacity, 0, 1) };
  }));

  const getCanvasPoint = (event: React.PointerEvent<HTMLElement>) => {
    const rect = canvasWrapRef.current?.getBoundingClientRect();
    if (!rect || !rect.width || !rect.height) return { x: 0, y: 0 };
    return { x: (event.clientX - rect.left) * canvasSize.width / rect.width, y: (event.clientY - rect.top) * canvasSize.height / rect.height };
  };

  const beginCameraInteraction = (mode: CameraDragMode, event: React.PointerEvent<HTMLElement>) => {
    const layer = layers.find((item) => item.kind === 'camera');
    if (!layer || layer.locked || !layer.visible || !cameraEnabled) return;
    const point = getCanvasPoint(event);
    cameraDragRef.current = { mode, pointerId: event.pointerId, startX: point.x, startY: point.y, startLayer: layer, startFrame: recordingLayerFrame(layer, canvasSize.width, canvasSize.height) };
    setSelectedLayerId(layer.id);
    canvasWrapRef.current?.setPointerCapture?.(event.pointerId);
    event.preventDefault();
  };

  const continueCameraInteraction = (event: React.PointerEvent<HTMLElement>) => {
    const drag = cameraDragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    const point = getCanvasPoint(event);
    const deltaX = point.x - drag.startX;
    const deltaY = point.y - drag.startY;
    if (drag.mode === 'move') {
      updateLayer('camera', { x: drag.startLayer.x + deltaX / canvasSize.width * 100, y: drag.startLayer.y + deltaY / canvasSize.height * 100 });
    } else {
      const baseWidth = drag.startLayer.fullFrame ? canvasSize.width : Math.min(canvasSize.width, canvasSize.height) * .31 * 1.35;
      updateLayer('camera', { scale: (drag.startFrame.width + deltaX) / baseWidth });
    }
    event.preventDefault();
  };

  const endCameraInteraction = (event: React.PointerEvent<HTMLElement>) => {
    if (cameraDragRef.current?.pointerId !== event.pointerId) return;
    if (canvasWrapRef.current?.hasPointerCapture?.(event.pointerId)) canvasWrapRef.current.releasePointerCapture(event.pointerId);
    cameraDragRef.current = null;
  };

  const applyPreset = (preset: RecordingScenePreset) => {
    if (currentCaptureState === 'recording' || currentCaptureState === 'paused' || currentCaptureState === 'finalizing' || currentCaptureState === 'processing') { showNotice('Detén la grabación antes de cambiar la composición.'); return; }
    const next = recordingPresetState(preset);
    setActivePresetId(preset.id);
    setLayers(next.layers);
    setCustomBackground(next.background);
    setSelectedLayerId(next.selectedLayerId);
    setAspectId(next.aspect);
    setScreenEnabled(next.screenEnabled);
    setCameraEnabled(next.cameraEnabled);
    setMicrophoneEnabled(next.microphoneEnabled);
    setSystemAudio(next.systemAudio);
    setAudioOnlyConfirmed(false);
    setCompositionReady(false);
    setActualMetrics({});
    setAudioWarning(null);
    setSourceDiagnostics((current) => ({
      screen: { ...current.screen, configured: next.screenEnabled },
      camera: { ...current.camera, configured: next.cameraEnabled },
      microphone: { ...current.microphone, configured: next.microphoneEnabled },
    }));
    setDiagnostic(`Composición aplicada · ${preset.name}. Las fuentes se activan sólo al pulsar «Probar fuentes».`);
  };

  const saveCustomPreset = () => {
    if (!project) return;
    const current = project.recordingScenes?.find((preset) => preset.id === activePresetId);
    const camera = layers.find((layer) => layer.kind === 'camera');
    const poli = layers.find((layer) => layer.kind === 'poli');
    const title = layers.find((layer) => layer.kind === 'title');
    const preset = { ...(current ?? templateToPreset({ name: 'Escena personalizada', template: 'custom', description: 'Escena creada en Recording Studio.', cameraShape: camera?.cameraShape ?? 'rounded', cameraX: camera?.x ?? 82, cameraY: camera?.y ?? 78, cameraScale: camera?.scale ?? .22, showPoli: Boolean(poli?.visible), showTitle: Boolean(title?.visible), title: title?.text, background: customBackground, aspect: aspectId, cameraFit: camera?.fit ?? 'cover', cameraZoom: camera?.zoom ?? 1, cameraCropX: camera?.cropX ?? 0, cameraCropY: camera?.cropY ?? 0, cameraFullFrame: camera?.fullFrame ?? false, screenVisible: Boolean(layers.find((layer) => layer.kind === 'screen')?.visible), cameraVisible: Boolean(camera?.visible), microphoneEnabled, systemAudio }, makeId('recording-scene'))), cameraShape: camera?.cameraShape ?? 'rounded', cameraX: camera?.x ?? 82, cameraY: camera?.y ?? 78, cameraScale: camera?.scale ?? .22, showPoli: Boolean(poli?.visible), showTitle: Boolean(title?.visible), title: title?.text, background: customBackground, aspect: aspectId, cameraFit: camera?.fit ?? 'cover', cameraZoom: camera?.zoom ?? 1, cameraCropX: camera?.cropX ?? 0, cameraCropY: camera?.cropY ?? 0, cameraFullFrame: camera?.fullFrame ?? false, screenVisible: Boolean(layers.find((layer) => layer.kind === 'screen')?.visible), cameraVisible: Boolean(camera?.visible), microphoneEnabled, systemAudio, updatedAt: now() };
    updateProject({ recordingScenes: [...(project.recordingScenes ?? []).filter((item) => item.id !== preset.id), preset] });
    setActivePresetId(preset.id); showNotice('Escena de grabación guardada en el proyecto.');
  };

  const selectPreset = (preset: RecordingScenePreset) => {
    applyPreset(preset);
  };

  const saveScript = () => {
    if (!project || !teleprompterText.trim()) return;
    const timestamp = now();
    const id = teleprompterScriptId || makeId('teleprompter');
    const script: TeleprompterScript = { id, name: teleprompterName.trim() || 'Guion sin título', text: teleprompterText, classification: teleprompterClassification, createdAt: scripts.find((item) => item.id === id)?.createdAt ?? timestamp, updatedAt: timestamp };
    updateProject({ teleprompterScripts: [...scripts.filter((item) => item.id !== id), script] });
    setTeleprompterScriptId(id); showNotice('Guion guardado en el proyecto.');
  };

  const duplicateScript = () => {
    if (!teleprompterText.trim()) return;
    const id = makeId('teleprompter'); const timestamp = now();
    updateProject({ teleprompterScripts: [...scripts, { id, name: `${teleprompterName} · copia`, text: teleprompterText, classification: 'draft', createdAt: timestamp, updatedAt: timestamp }] });
    setTeleprompterScriptId(id); setTeleprompterName(`${teleprompterName} · copia`);
  };

  const deleteScript = () => {
    if (!project || !teleprompterScriptId) return;
    updateProject({ teleprompterScripts: scripts.filter((script) => script.id !== teleprompterScriptId) }); setTeleprompterScriptId(''); showNotice('Guion retirado del proyecto.');
  };

  const exportScript = () => {
    const url = URL.createObjectURL(new Blob([teleprompterText], { type: 'text/plain;charset=utf-8' })); const link = document.createElement('a'); link.href = url; link.download = `${teleprompterName || 'guion'}.txt`; link.click(); URL.revokeObjectURL(url);
  };

  const importScript = async (file: File) => { setTeleprompterText(await file.text()); setTeleprompterName(file.name.replace(/\.txt$/i, '')); setTeleprompterScriptId(''); };

  const previewRecording = async (asset: MediaAsset) => {
    previewReleaseRef.current?.();
    const resolved = await resolveMediaSource(asset.dataUrl, asset.storageKey);
    if (!resolved) { showNotice('No se encontró el archivo local para reproducirlo.'); return; }
    previewReleaseRef.current = resolved.revoke;
    setPreviewUrl(resolved.url);
  };

  const downloadRecording = async (asset: MediaAsset) => {
    const resolved = await resolveMediaSource(asset.dataUrl, asset.storageKey);
    if (!resolved) { showNotice('No se encontró el archivo local para descargarlo.'); return; }
    const link = document.createElement('a'); link.href = resolved.url; link.download = asset.originalFileName || `${asset.name}.webm`; link.click();
    resolved.revoke();
  };

  const convertSelectedToMp4 = async () => {
    const asset = recordingAssets.find((item) => item.id === selectedRecordingId);
    if (!asset) return;
    setConvertState('converting'); setDiagnostic('FFmpeg local está convirtiendo una copia H.264/AAC; el WebM original se conserva.');
    try {
      const blob = await getMediaBlob(asset.storageKey); if (!blob) throw new Error('No se encontró el original en IndexedDB.');
      const job = await createMediaJob(blob, asset.originalFileName, 'convert', { format: 'mp4', videoCodec: 'libx264', audioCodec: 'aac' });
      const completed = await waitForMediaJob(job.id, (update) => setDiagnostic(`Conversión MP4 local · ${update.progress}% · ${update.message}`));
      const artifact = await fetchMediaArtifact(completed); const id = makeId('recording-mp4'); const key = mediaStorageKey(project?.id ?? 'project', id); await putMediaBlob(key, artifact, { name: `${asset.name}.mp4`, createdAt: now() });
      const metadata = completed.artifacts[0]?.metadata; const converted: MediaAsset = { ...asset, id, name: `${asset.name} · MP4`, storageKey: key, dataUrl: mediaReference(key), originalFileName: `${asset.name}.mp4`, mimeType: artifact.type || 'video/mp4', sizeBytes: artifact.size, containerFormat: 'mp4', width: metadata?.width ?? asset.width, height: metadata?.height ?? asset.height, duration: metadata?.duration ?? asset.duration, videoCodec: metadata?.videoCodec ?? 'h264', audioCodec: metadata?.audioCodec ?? 'aac', sha256: await sha256Blob(artifact), importedAt: now(), status: 'ready', processingState: 'completed' };
      addMediaAsset(converted); setSelectedRecordingId(id); setConvertState('done'); setDiagnostic(`MP4 listo · ${formatBytes(artifact.size)} · original WebM conservado.`); showNotice('Copia MP4 H.264/AAC guardada en Media Vault.');
    } catch (error) { setConvertState('error'); setDiagnostic(captureErrorMessage(error)); }
  };

  const openInEditor = () => {
    if (!selectedRecordingId) { showNotice('Selecciona una grabación guardada primero.'); return; }
    const layerId = addMediaLayer(selectedSceneId, selectedRecordingId, 'main');
    if (layerId) { setView('editor'); showNotice('Grabación añadida como capa principal en Hybrid Editor.'); }
  };

  useEffect(() => () => { previewReleaseRef.current?.(); void clearCapture(); }, [clearCapture]);

  if (!project) return <div className="recording-page"><p>No hay proyecto activo.</p></div>;

  const stateLabel: Record<CaptureState, string> = { idle: 'Preparado', requesting: 'Solicitando permisos', previewing: 'Vista previa', recording: 'Grabando', paused: 'En pausa', finalizing: 'Finalizando', processing: 'Procesando', saved: 'Guardado', cancelled: 'Cancelado', error: 'Error' };
  const cameraFrame = cameraLayer ? recordingLayerFrame(cameraLayer, canvasSize.width, canvasSize.height) : undefined;
  const compositionLocked = currentCaptureState === 'recording' || currentCaptureState === 'paused' || currentCaptureState === 'finalizing' || currentCaptureState === 'processing';
  const pendingSourceLabels = [
    screenEnabled && !sourceDiagnostics.screen.active ? 'pantalla' : undefined,
    cameraEnabled && !sourceDiagnostics.camera.active ? 'cámara' : undefined,
    microphoneEnabled && !sourceDiagnostics.microphone.active ? 'micrófono' : undefined,
  ].filter((label): label is string => Boolean(label));
  const words = teleprompterText.trim() ? teleprompterText.trim().split(/\s+/).length : 0;
  const readingDuration = words ? Math.ceil(words / Math.max(1, teleprompterSpeed / 60)) : 0;

  return <div className="recording-page">
    <video ref={screenVideoRef} className="recording-source-video" autoPlay muted playsInline aria-hidden="true" />
    <video ref={cameraVideoRef} className="recording-source-video" autoPlay muted playsInline aria-hidden="true" />
    <div className="page-header recording-header"><div><div className="eyebrow">Hito D.4 · captura local autorizada</div><h1>Recording Studio<span className="accent-dot">.</span></h1><p className="page-description">Pantalla, cámara, micrófono, teleprompter y PiP en una composición local. Los permisos se solicitan sólo desde tus botones.</p></div><div className="recording-privacy"><ShieldCheck size={15} /><span>Sólo este navegador · sin streaming</span></div></div>

    <div className="recording-statebar"><div className={`recording-state-dot ${currentCaptureState}`} /><strong>{stateLabel[currentCaptureState]}</strong><span>{diagnostic}</span><div className="recording-state-meta"><span><TimerIcon /> {formatClock(elapsed)}</span><span><Video size={12} /> Canvas {canvasSize.width}×{canvasSize.height}</span><span><Gauge size={12} /> {Math.round(actualMetrics.fps ?? frameRate)} fps</span>{activeCaptureRef.current?.recorder?.mimeType && <span>{activeCaptureRef.current.recorder.mimeType}</span>}</div></div>

    <div className="recording-quick-controls"><label>Cuenta atrás <select className="recording-select" value={countdownSeconds} onChange={(event) => setCountdownSeconds(Number(event.target.value))}><option value={0}>Sin cuenta atrás</option><option value={3}>3 s</option><option value={5}>5 s</option><option value={10}>10 s</option></select></label><label className="recording-check"><input type="checkbox" checked={mirrorCamera} onChange={(event) => setMirrorCamera(event.target.checked)} /> Espejar cámara</label><span><ShieldCheck size={12} /> El visor sólo solicita permisos al iniciar una fuente.</span></div>

    <div className="recording-project-audio-control"><label className="recording-check"><input type="checkbox" checked={includeProjectAudio} onChange={(event) => setIncludeProjectAudio(event.target.checked)} /> Incluir mixer del proyecto</label><span>{project.audioTracks.length ? `${project.audioTracks.length} pista(s): Kokoro, grabaciones, música o SFX` : 'Sin pistas de audio en el proyecto'}</span></div>

    <div className="recording-library-actions"><span>{selectedRecordingId ? 'Grabación seleccionada en Media Vault' : 'Selecciona una grabación guardada para reproducirla o descargarla'}</span><button className="btn btn-secondary" disabled={!selectedRecordingId} onClick={() => { const asset = recordingAssets.find((item) => item.id === selectedRecordingId); if (asset) void previewRecording(asset); }}><Play size={12} /> Reproducir</button><button className="btn btn-secondary" disabled={!selectedRecordingId} onClick={() => { const asset = recordingAssets.find((item) => item.id === selectedRecordingId); if (asset) void downloadRecording(asset); }}><Download size={12} /> Descargar</button></div>
    {previewUrl && <div className="recording-inline-player"><video controls autoPlay preload="metadata" src={previewUrl} /><button className="btn btn-quiet" onClick={() => { previewReleaseRef.current?.(); previewReleaseRef.current = undefined; setPreviewUrl(null); }}>Cerrar reproducción</button></div>}

    {!screenEnabled && !cameraEnabled && microphoneEnabled && <label className="recording-audio-only-confirm recording-check"><input type="checkbox" checked={audioOnlyConfirmed} onChange={(event) => setAudioOnlyConfirmed(event.target.checked)} /> Confirmo que quiero grabar sólo audio (sin composición de vídeo)</label>}
    <SourceDiagnosticsPanel diagnostics={sourceDiagnostics} compositionReady={compositionReady} disabled={currentCaptureState === 'recording' || currentCaptureState === 'paused' || currentCaptureState === 'finalizing' || currentCaptureState === 'processing'} onRestart={restartCaptureSource} />
    {pendingSourceLabels.length > 0 && <div className="recording-source-placeholder-note" role="status"><AlertTriangle size={14} /><span>Composición aplicada. Fuentes pendientes: {pendingSourceLabels.join(', ')}. El diseño ya está listo; activa los permisos sólo cuando quieras probarlas.</span><button className="btn btn-secondary" disabled={compositionLocked} onClick={() => void startPreview()}><Play size={12} /> Activar fuentes</button></div>}

    <div className="recording-main-grid">
      <section className="recording-card recording-preview-card"><div className="recording-card-header"><div><span className="eyebrow">Visor de composición</span><h2>Escena activa · {project.name}</h2></div><div className={`recording-live-indicator ${currentCaptureState === 'recording' ? 'active' : ''}`}><Circle size={9} fill="currentColor" /> {currentCaptureState === 'recording' ? 'REC' : 'LOCAL'}</div></div><div ref={stageRef} className="recording-stage"><div ref={canvasWrapRef} className="recording-canvas-wrap" style={{ aspectRatio: `${canvasSize.width} / ${canvasSize.height}` }} onPointerMove={continueCameraInteraction} onPointerUp={endCameraInteraction} onPointerCancel={endCameraInteraction}><canvas ref={canvasRef} aria-label="Vista previa de la composición de grabación" />{cameraLayer?.visible && cameraEnabled && cameraFrame && <div className={`recording-camera-interaction ${selectedLayerId === 'camera' ? 'selected' : ''}`} aria-label="Marco de cámara" style={{ left: `${cameraFrame.x / canvasSize.width * 100}%`, top: `${cameraFrame.y / canvasSize.height * 100}%`, width: `${cameraFrame.width / canvasSize.width * 100}%`, height: `${cameraFrame.height / canvasSize.height * 100}%` }} onPointerDown={(event) => beginCameraInteraction('move', event)} onPointerMove={continueCameraInteraction} onPointerUp={endCameraInteraction} onPointerCancel={endCameraInteraction}><span className="recording-camera-resize-handle" role="button" aria-label="Redimensionar cámara" onPointerDown={(event) => { event.stopPropagation(); beginCameraInteraction('resize', event); }} onPointerMove={continueCameraInteraction} onPointerUp={endCameraInteraction} onPointerCancel={endCameraInteraction} /></div>}</div><div className="recording-stage-hud"><span>{quality.label} · {canvasSize.width}×{canvasSize.height} · {frameRate} fps</span><span>{screenEnabled ? 'pantalla' : ''}{cameraEnabled ? ' + cámara' : ''}{microphoneEnabled ? ' + mic' : ''}</span></div>{countdownRemaining > 0 && <div className="recording-countdown">{countdownRemaining}</div>}</div><div className="recording-preview-actions"><button className="btn btn-secondary" disabled={currentCaptureState === 'recording' || currentCaptureState === 'paused' || currentCaptureState === 'finalizing'} onClick={() => currentCaptureState === 'previewing' ? stopPreview() : void startPreview()}>{currentCaptureState === 'previewing' ? <><Square size={13} /> Detener vista previa</> : <><Play size={13} /> Probar fuentes</>}</button>{currentCaptureState === 'recording' && <button className="btn btn-secondary" onClick={pauseRecording}><Pause size={13} /> Pausar</button>}{currentCaptureState === 'paused' && <button className="btn btn-secondary" onClick={resumeRecording}><Play size={13} /> Reanudar</button>}{(currentCaptureState === 'recording' || currentCaptureState === 'paused') && <button className="btn btn-danger" onClick={stopRecording}><Square size={13} /> Finalizar</button>}{(currentCaptureState === 'recording' || currentCaptureState === 'paused' || currentCaptureState === 'finalizing') && <button className="btn btn-quiet" onClick={cancelRecording}><X size={13} /> Cancelar</button>}{currentCaptureState !== 'recording' && currentCaptureState !== 'paused' && <button className="btn btn-primary" disabled={!screenEnabled && !cameraEnabled && !microphoneEnabled || !capabilities.mediaRecorder} onClick={startRecording}><Circle size={13} fill="currentColor" /> Grabar {countdownSeconds ? `· ${countdownSeconds}s` : ''}</button>}</div></section>

      <aside className="recording-card recording-sources-card"><div className="recording-card-header"><div><span className="eyebrow">Fuentes autorizadas</span><h2>Entrada y dispositivos</h2></div><button className="small-icon-btn" onClick={() => void refreshDevices()} title="Actualizar dispositivos"><RefreshCw size={14} /></button></div><SourceToggle icon={<ScreenShare size={16} />} label="Pantalla, ventana o pestaña" checked={screenEnabled} onChange={setScreenEnabled} detail={systemAudio ? 'Audio del sistema solicitado si el navegador lo ofrece.' : 'Sin audio del sistema.'} /><label className="recording-check"><input type="checkbox" checked={systemAudio} disabled={!screenEnabled} onChange={(event) => setSystemAudio(event.target.checked)} /> Incluir audio de pantalla cuando esté disponible</label><SourceToggle icon={<Camera size={16} />} label="Cámara" checked={cameraEnabled} onChange={setCameraEnabled} detail="La resolución real se muestra tras el permiso." />{cameraEnabled && <select className="recording-select" aria-label="Cámara" value={cameraDeviceId} onChange={(event) => setCameraDeviceId(event.target.value)}><option value="">Cámara predeterminada</option>{cameraDevices.map((device) => <option key={device.deviceId} value={device.deviceId}>{device.label}</option>)}</select>}<SourceToggle icon={<Mic2 size={16} />} label="Micrófono" checked={microphoneEnabled} onChange={setMicrophoneEnabled} detail="Cancelación de eco y reducción de ruido solicitadas." />{microphoneEnabled && <select className="recording-select" aria-label="Micrófono" value={microphoneDeviceId} onChange={(event) => setMicrophoneDeviceId(event.target.value)}><option value="">Micrófono predeterminado</option>{microphoneDevices.map((device) => <option key={device.deviceId} value={device.deviceId}>{device.label}</option>)}</select>}<div className="recording-field-grid"><label>Formato<select className="recording-select" aria-label="Formato de composición" disabled={compositionLocked} value={aspectId} onChange={(event) => setAspectId(event.target.value as RecordingAspect)}><option value="vertical">Vertical · 9:16 · {quality.height}×{quality.width}</option><option value="horizontal">Horizontal · 16:9 · {quality.width}×{quality.height}</option><option value="square">Cuadrado · 1:1 · {quality.height}×{quality.height}</option></select></label><label>Calidad<select className="recording-select" disabled={compositionLocked} value={qualityId} onChange={(event) => setQualityId(event.target.value as QualityId)}>{QUALITY_PRESETS.map((preset) => <option key={preset.id} value={preset.id}>{preset.label} · {preset.width}×{preset.height}</option>)}</select></label><label>FPS<select className="recording-select" value={frameRate} onChange={(event) => setFrameRate(Number(event.target.value))}><option value={24}>24</option><option value={30}>30</option><option value={60}>60</option></select></label></div><div className="recording-capability-note"><CheckCircle2 size={13} /> Canvas final {canvasSize.width}×{canvasSize.height} · MediaRecorder {capabilities.mediaRecorder ? 'disponible' : 'no disponible'} · Canvas {capabilities.canvasCapture ? 'disponible' : 'no disponible'} · MIME {capabilities.supportedMimeTypes[0] ?? 'nativo'}</div><div className="recording-level"><span>Mezcla final · RMS</span><div><i style={{ width: `${Math.min(100, Math.round(audioLevel * 240))}%` }} /></div><output>{audioLevel > AUDIO_SILENCE_THRESHOLD ? `${Math.round(audioLevel * 100)}%` : 'sin señal detectada'}</output></div><AudioMeterPanel meters={audioMeters} contextState={audioContextState} trackState={audioTrackState} warning={audioWarning} /></aside>
    </div>

    <div className="recording-workbench-grid"><section className="recording-card"><div className="recording-card-header"><div><span className="eyebrow">PiP y capas</span><h2>Composición no destructiva</h2></div><button className="btn btn-quiet" onClick={saveCustomPreset}><Save size={12} /> Guardar escena</button></div><div className="recording-template-row">{[...RECORDING_TEMPLATES.map((template) => templateToPreset(template, `builtin-${template.template}`)), ...(project.recordingScenes ?? [])].map((preset) => <button key={preset.id} className={`recording-template ${activePresetId === preset.id ? 'active' : ''}`} disabled={compositionLocked} onClick={() => selectPreset(preset)}><strong>{preset.name}</strong><small>{preset.description}</small></button>)}</div><div className="recording-layer-list">{layers.map((layer) => <button className={`recording-layer-row ${selectedLayerId === layer.id ? 'active' : ''}`} key={layer.id} onClick={() => setSelectedLayerId(layer.id)}><Layers3 size={13} /><span>{layer.name}</span><small>{layer.kind}</small><span className="layer-row-actions" onClick={(event) => { event.stopPropagation(); updateLayer(layer.id, { visible: !layer.visible }); }}>{layer.visible ? <Eye size={13} /> : <EyeOff size={13} />}</span>{layer.locked ? <Lock size={12} /> : <Unlock size={12} />}</button>)}</div>{selectedLayer && <div className="recording-layer-editor"><div className="recording-layer-editor-title"><strong>{selectedLayer.name}</strong><span>Precision Engine · x/y en porcentaje</span></div><div className="recording-field-grid four"><label>X<input type="range" min="0" max="100" step="1" value={selectedLayer.x} disabled={selectedLayer.locked} onChange={(event) => updateLayer(selectedLayer.id, { x: Number(event.target.value) })} /><output>{Math.round(selectedLayer.x)}%</output></label><label>Y<input type="range" min="0" max="100" step="1" value={selectedLayer.y} disabled={selectedLayer.locked} onChange={(event) => updateLayer(selectedLayer.id, { y: Number(event.target.value) })} /><output>{Math.round(selectedLayer.y)}%</output></label><label>Escala<input type="range" min=".1" max="2" step=".01" value={selectedLayer.scale} disabled={selectedLayer.locked} onChange={(event) => updateLayer(selectedLayer.id, { scale: Number(event.target.value) })} /><output>{selectedLayer.scale.toFixed(2)}×</output></label><label>Opacidad<input type="range" min="0" max="1" step=".01" value={selectedLayer.opacity} disabled={selectedLayer.locked} onChange={(event) => updateLayer(selectedLayer.id, { opacity: Number(event.target.value) })} /><output>{Math.round(selectedLayer.opacity * 100)}%</output></label></div>{selectedLayer.kind === 'camera' && <div className="recording-shape-row"><span>Forma de cámara</span>{(['rectangle', 'rounded', 'square', 'circle'] as RecordingCameraShape[]).map((shape) => <button key={shape} className={`btn ${selectedLayer.cameraShape === shape ? 'btn-primary' : 'btn-quiet'}`} onClick={() => updateLayer(selectedLayer.id, { cameraShape: shape })}>{shape}</button>)}<label className="recording-check"><input type="checkbox" checked={Boolean(cameraLayer?.visible)} onChange={(event) => updateLayer('camera', { visible: event.target.checked })} /> visible</label></div>}{selectedLayer.kind === 'camera' && <CameraCompositionControls layer={selectedLayer} onChange={updateLayer} />}{selectedLayer.kind === 'title' && <input className="recording-input" value={selectedLayer.text ?? ''} onChange={(event) => updateLayer(selectedLayer.id, { text: event.target.value })} placeholder="Título de la composición" />}</div>}<button className="recording-advanced-toggle" onClick={() => setShowAdvanced((value) => !value)}><Settings2 size={13} /> {showAdvanced ? 'Ocultar' : 'Mostrar'} controles avanzados</button>{showAdvanced && <div className="recording-advanced"><label>Fondo <input type="color" value={customBackground} onChange={(event) => setCustomBackground(event.target.value)} /></label><span>El teleprompter permanece fuera de esta composición por defecto.</span></div>}</section>

      <section className="recording-card teleprompter-card"><div className="recording-card-header"><div><span className="eyebrow">Lectura en vivo</span><h2>Teleprompter</h2></div><div className="teleprompter-wpm"><Gauge size={13} /> {teleprompterSpeed} WPM</div></div><div className="teleprompter-toolbar"><input className="recording-input" value={teleprompterName} onChange={(event) => setTeleprompterName(event.target.value)} placeholder="Nombre del guion" /><button className="small-icon-btn" onClick={() => teleprompterInputRef.current?.click()} title="Importar TXT"><Upload size={13} /></button><input ref={teleprompterInputRef} hidden type="file" accept=".txt,text/plain" onChange={(event) => { const file = event.target.files?.[0]; if (file) void importScript(file); event.target.value = ''; }} /><button className="small-icon-btn" onClick={saveScript} title="Guardar guion"><Save size={13} /></button><button className="small-icon-btn" onClick={duplicateScript} title="Duplicar guion"><Copy size={13} /></button><button className="small-icon-btn" onClick={exportScript} title="Exportar TXT"><Download size={13} /></button><button className="small-icon-btn danger" onClick={deleteScript} title="Eliminar guion"><Trash2 size={13} /></button></div><textarea className="teleprompter-editor" aria-label="Texto del teleprompter" value={teleprompterText} onChange={(event) => setTeleprompterText(event.target.value)} /><div className="teleprompter-controls"><label>Velocidad <output>{teleprompterSpeed} WPM</output><input type="range" min="60" max="260" step="5" value={teleprompterSpeed} onChange={(event) => setTeleprompterSpeed(Number(event.target.value))} /></label><label>Tamaño <output>{teleprompterFontSize}px</output><input type="range" min="16" max="48" step="1" value={teleprompterFontSize} onChange={(event) => setTeleprompterFontSize(Number(event.target.value))} /></label><label>Interlineado <output>{teleprompterLineHeight.toFixed(2)}</output><input type="range" min="1.1" max="2.2" step=".05" value={teleprompterLineHeight} onChange={(event) => setTeleprompterLineHeight(Number(event.target.value))} /></label></div><div className="teleprompter-reader-wrap"><div className={`teleprompter-reader ${teleprompterMirror ? 'mirrored' : ''}`}><div className="teleprompter-reader-copy" style={{ transform: `translateY(-${teleprompterOffset}px)`, fontSize: `${teleprompterFontSize}px`, lineHeight: teleprompterLineHeight }}>{teleprompterText || 'Escribe aquí el texto que quieres leer.'}</div><span className="teleprompter-active-line" /></div><div className="teleprompter-reader-actions"><button className="btn btn-primary" onClick={() => setTeleprompterPlaying((value) => !value)}>{teleprompterPlaying ? <><Pause size={12} /> Pausar</> : <><Play size={12} /> Reproducir</>}</button><button className="btn btn-quiet" onClick={() => { setTeleprompterPlaying(false); setTeleprompterOffset(0); }}><RotateCcw size={12} /> Reiniciar</button><button className="btn btn-quiet" onClick={() => { if (stageRef.current?.requestFullscreen) void stageRef.current.requestFullscreen(); }}><Maximize2 size={12} /> Visor</button><button className={`btn ${teleprompterMirror ? 'btn-primary' : 'btn-quiet'}`} onClick={() => setTeleprompterMirror((value) => !value)}>Espejo</button></div></div><div className="teleprompter-meta"><span>{words} palabras</span><span>Lectura estimada · {formatClock(readingDuration)}</span><span>línea activa · seguimiento local</span></div><div className="teleprompter-warning"><AlertTriangle size={13} /> No aparece en el export por defecto. Si compartes la ventana donde está este panel, el navegador puede capturarlo.</div><div className="teleprompter-library"><div className="teleprompter-library-head"><strong>Guiones del proyecto</strong><label><Search size={12} /><input value={teleprompterSearch} onChange={(event) => setTeleprompterSearch(event.target.value)} placeholder="Buscar" /></label></div>{visibleScripts.map((script) => <button key={script.id} className={`teleprompter-script-row ${script.id === teleprompterScriptId ? 'active' : ''}`} onClick={() => { setTeleprompterScriptId(script.id); setTeleprompterOffset(0); }}><FileText size={12} /><span>{script.name}</span><small>{script.classification}</small></button>)}{!visibleScripts.length && <small className="recording-muted">Guarda el primer guion para encontrarlo aquí.</small>}</div></section></div>

    <section className="recording-card recording-script-classification"><div><span className="eyebrow">Archivo editorial</span><strong>Clasificación del guion</strong><small>Se conserva junto al proyecto y no se mezcla con el vídeo exportado.</small></div><select className="recording-select" value={teleprompterClassification} onChange={(event) => setTeleprompterClassification(event.target.value as TeleprompterScript['classification'])}><option value="draft">Borrador</option><option value="ready">Listo para grabar</option><option value="archived">Archivado</option></select><button className="btn btn-secondary" onClick={saveScript}><Save size={12} /> Guardar clasificación</button></section>

    <section className="recording-card recording-library"><div className="recording-card-header"><div><span className="eyebrow">Media Vault · originales preservados</span><h2>Grabaciones guardadas</h2></div><div className="button-row"><button className="btn btn-secondary" disabled={!selectedRecordingId || convertState === 'converting'} onClick={() => void convertSelectedToMp4()}><Film size={13} /> {convertState === 'converting' ? 'Convirtiendo…' : 'Crear MP4 local'}</button><button className="btn btn-primary" disabled={!selectedRecordingId} onClick={openInEditor}><Layers3 size={13} /> Abrir en Hybrid Editor</button></div></div>{recordingAssets.length ? <div className="recording-library-list">{recordingAssets.map((asset) => <button key={asset.id} className={`recording-library-item ${selectedRecordingId === asset.id ? 'active' : ''}`} onClick={() => setSelectedRecordingId(asset.id)}><div className="recording-library-icon"><Film size={16} /></div><div><strong>{asset.name}</strong><small>{asset.mimeType} · {formatBytes(asset.sizeBytes)} · {formatClock(asset.duration ?? 0)} · {asset.width}×{asset.height} · {asset.fps} fps</small><span>{asset.sha256 ? `SHA-256 ${asset.sha256.slice(0, 16)}…` : 'hash pendiente'} · IndexedDB local · {asset.recording?.audioSilent ? 'AUDIO SILENCIOSO' : asset.recording?.audioRms && asset.recording.audioRms > AUDIO_SILENCE_THRESHOLD ? `audio verificado · ${asset.recording.audioRmsDb?.toFixed(1) ?? '—'} dB RMS` : 'audio no verificado / bajo'}</span></div><span className="recording-library-check">{selectedRecordingId === asset.id ? <CheckCircle2 size={15} /> : <Circle size={15} />}</span></button>)}</div> : <div className="recording-empty"><Film size={22} /><strong>Aún no hay grabaciones de este proyecto</strong><span>Autoriza una fuente y pulsa Grabar. El primer vídeo se guardará como referencia media:// en IndexedDB.</span></div>}</section>

    <div className="recording-footer-note"><ShieldCheck size={14} /><span>Privacidad: las pistas se detienen al finalizar o cancelar, los object URLs se revocan, el AudioContext se cierra y no se envía contenido a servicios externos. El audio del sistema depende de lo que ofrezca Chrome/Edge para la superficie elegida.</span></div>
  </div>;
}

function CameraCompositionControls({ layer, onChange }: { layer: RecordingLayer; onChange: (id: string, patch: Partial<RecordingLayer>) => void }) {
  return <div className="recording-camera-controls"><label>Encuadre<select className="recording-select" aria-label="Encuadre de cámara" value={layer.fit ?? 'cover'} onChange={(event) => onChange(layer.id, { fit: event.target.value as RecordingCameraFit })}><option value="contain">Ajustar · contain · imagen completa</option><option value="cover">Rellenar · cover · recorte proporcional</option></select></label><label>Zoom<input type="range" min="1" max="3" step=".01" value={layer.zoom ?? 1} onChange={(event) => onChange(layer.id, { zoom: Number(event.target.value) })} /><output>{(layer.zoom ?? 1).toFixed(2)}×</output></label><label>Recorte X<input type="range" min="-1" max="1" step=".01" value={layer.cropX ?? 0} onChange={(event) => onChange(layer.id, { cropX: Number(event.target.value) })} /><output>{Math.round((layer.cropX ?? 0) * 100)}%</output></label><label>Recorte Y<input type="range" min="-1" max="1" step=".01" value={layer.cropY ?? 0} onChange={(event) => onChange(layer.id, { cropY: Number(event.target.value) })} /><output>{Math.round((layer.cropY ?? 0) * 100)}%</output></label></div>;
}

function AudioMeterPanel({ meters, contextState, trackState, warning }: { meters: AudioMeterUi[]; contextState: string; trackState: { count: number; enabled: boolean; live: boolean }; warning: string | null }) {
  return <div className="recording-audio-diagnostics" aria-live="polite">
    <div className="recording-audio-diagnostics-head"><strong>Cadena de audio real</strong><small>AudioContext: {contextState} · destino: {trackState.count} track{trackState.count === 1 ? '' : 's'} {trackState.live ? 'live' : 'no live'}</small></div>
    <div className="recording-audio-meter-list">{meters.length ? meters.map((meter, index) => <div className="recording-audio-meter" key={`${meter.key}-${index}`}><div className="recording-audio-meter-label"><span>{meter.label}</span><output>{meter.rms > AUDIO_SILENCE_THRESHOLD ? `${linearToDecibels(meter.rms).toFixed(1)} dB RMS` : 'sin señal'}</output></div><div className="recording-level"><i style={{ width: `${Math.min(100, Math.round(meter.rms * 240))}%` }} /></div></div>) : <small className="recording-muted">Inicia la vista previa y la grabación para medir cada entrada.</small>}</div>
    {warning && <div className="recording-audio-warning" role="alert"><AlertTriangle size={13} /> {warning}</div>}
  </div>;
}

function SourceToggle({ icon, label, checked, onChange, detail }: { icon: React.ReactNode; label: string; checked: boolean; onChange: (value: boolean) => void; detail: string }) {
  return <label className={`recording-source-toggle ${checked ? 'checked' : ''}`}><span className="recording-source-icon">{icon}</span><span><strong>{label}</strong><small>{detail}</small></span><input type="checkbox" checked={checked} onChange={(event) => onChange(event.target.checked)} /></label>;
}

function SourceDiagnosticsPanel({ diagnostics, compositionReady, disabled, onRestart }: { diagnostics: SourceDiagnostics; compositionReady: boolean; disabled: boolean; onRestart: (key: CaptureSourceKey) => void }) {
  const permissionLabel: Record<SourcePermission, string> = { 'not-requested': 'permiso no solicitado', granted: 'permiso concedido', denied: 'permiso denegado' };
  const keys: CaptureSourceKey[] = ['screen', 'camera', 'microphone'];
  return <section className="recording-card recording-diagnostics-card" aria-live="polite"><div className="recording-card-header"><div><span className="eyebrow">Diagnóstico temporal</span><h2>Fuentes reales</h2></div><span className={`recording-composition-status ${compositionReady ? 'ready' : 'waiting'}`}>{compositionReady ? 'composición válida' : 'esperando fotogramas'}</span></div><div className="recording-diagnostics-grid">{keys.map((key) => { const item = diagnostics[key]; const size = item.trackWidth && item.trackHeight ? `${item.trackWidth}×${item.trackHeight}` : '—'; const elementSize = item.elementWidth && item.elementHeight ? `${item.elementWidth}×${item.elementHeight}` : '—'; return <article className="recording-diagnostic-row" key={key}><div className="recording-diagnostic-title"><span className={`recording-diagnostic-dot ${item.active ? 'active' : item.configured ? 'warning' : 'off'}`} /><strong>{item.label}</strong><small>{item.configured ? 'configurada' : 'desactivada'} · {permissionLabel[item.permission]} · {item.active ? 'activa' : item.trackState}</small></div><div className="recording-diagnostic-values"><span>track {item.trackState}{item.muted ? ' · muted' : ''}{item.enabled === false && item.trackState === 'live' ? ' · disabled' : ''}</span><span>real {size}</span><span>elemento {elementSize}</span>{item.requestedFps && <span>FPS {item.requestedFps}→{item.observedFps ? Math.round(item.observedFps) : '—'}</span>}<span>frames {item.frames}</span>{item.deviceId && <span>id {item.deviceId.slice(0, 12)}…</span>}</div>{item.error && <small className="recording-diagnostic-error">{item.error}</small>}<button className="btn btn-quiet" disabled={disabled} onClick={() => onRestart(key)}><RefreshCw size={11} /> Reiniciar</button></article>; })}</div><p className="recording-diagnostics-note">REC sólo debe comenzar cuando las fuentes de vídeo habilitadas tengan dimensiones reales y entreguen fotogramas. El teleprompter no entra en el canvas salvo que compartas una ventana que lo contenga.</p></section>;
}

function TimerIcon() { return <span className="timer-icon">◷</span>; }
