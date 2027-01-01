export type StudioView = 'dashboard' | 'editor' | 'recording' | 'voice' | 'director' | 'ai-video' | 'production' | 'library';
export type ThemeMode = 'dark' | 'light';
export type ProjectStatus = 'editing' | 'rendering' | 'ready';
export type FormatPreset = 'vertical' | 'horizontal' | 'square' | 'portrait';
export type ProjectSchemaVersion = '0.1.0' | '0.2.0' | '0.2.2' | '0.3.0' | '0.3.1' | '0.3.2' | '0.3.3' | '0.4.0';
export type SceneSetting =
  | 'office'
  | 'congress'
  | 'street'
  | 'home'
  | 'university'
  | 'park'
  | 'tribunal'
  | 'newsroom';
export type CharacterId =
  | 'citizen'
  | 'politician'
  | 'student'
  | 'entrepreneur'
  | 'philosopher'
  | 'poli'
  | 'poli-mini';
export type ObjectId =
  | 'papers'
  | 'clock'
  | 'calendar'
  | 'constitution'
  | 'desk'
  | 'book'
  | 'laptop'
  | 'chart'
  | 'power'
  | 'flag'
  | 'speech';
export type Expression =
  | 'neutral'
  | 'happy'
  | 'sad'
  | 'angry'
  | 'surprised'
  | 'confused'
  | 'frustrated'
  | 'concerned'
  | 'tired'
  | 'fearful'
  | 'nervous'
  | 'reflective'
  | 'curious';
export type Motion =
  | 'neutral'
  | 'breathe'
  | 'blink'
  | 'talk'
  | 'walk'
  | 'run'
  | 'wave'
  | 'point'
  | 'think'
  | 'read'
  | 'celebrate'
  | 'present'
  | 'sit'
  | 'surprise'
  | 'nod'
  | 'deny'
  | 'goodbye'
  | 'point-left'
  | 'point-right'
  | 'hold-docs';

export type ElementKind = 'character' | 'object' | 'text' | 'shape' | 'media';
export type MediaLayerRole = 'main' | 'background' | 'secondary' | 'overlay';
export type MediaFit = 'contain' | 'cover' | 'fill';
export type MediaProxyQuality = 'auto' | 'original' | '360p' | '480p' | '720p';
export type MediaTransitionType = 'cut' | 'dissolve';

/**
 * A transition belongs to the incoming clip. It is a virtual overlap: the
 * timeline positions and source ranges remain unchanged.
 */
export interface MediaClipTransition {
  type: MediaTransitionType;
  duration: number;
}
export type ContentType = 'title' | 'narration' | 'dialogue' | 'education' | 'literal' | 'question' | 'source' | 'credit';
export type AnchorPointKind = 'floor' | 'seat' | 'desk' | 'hand' | 'document' | 'screen' | 'table' | 'door';
export type CameraMotion = 'none' | 'push' | 'pull' | 'pan-left' | 'pan-right' | 'follow';
export type TextAnimation = 'none' | 'fade' | 'slide-up' | 'slide-left' | 'pop';
export type TextStylePreset = 'plain' | 'headline' | 'dialogue' | 'label' | 'caption' | 'highlight';

export interface Resolution {
  width: number;
  height: number;
}

export interface CharacterAsset {
  id: CharacterId;
  name: string;
  role: string;
  description: string;
  accent: string;
  skin: string;
  clothing: string;
  defaultExpression: Expression;
  defaultMotion: Motion;
  tags: string[];
  variant?: 'mini' | 'pro';
  visualBounds?: { x: number; y: number; width: number; height: number };
  pivot?: { x: number; y: number };
  renderScale?: number;
  anchors?: AnchorPoint[];
}

export interface ObjectAsset {
  id: ObjectId;
  name: string;
  category: string;
  description: string;
  accent: string;
  anchors?: AnchorPoint[];
}

export interface AnchorPoint {
  id: string;
  label: string;
  kind: AnchorPointKind;
  x: number;
  y: number;
}

export interface AnchorBinding {
  enabled: boolean;
  parentId?: string;
  parentAnchor?: AnchorPointKind;
  selfAnchor?: AnchorPointKind;
  offsetX?: number;
  offsetY?: number;
  snap?: boolean;
}

export interface Keyframe {
  time: number;
  value: number;
  easing: 'linear' | 'ease-in' | 'ease-out' | 'ease-in-out';
}

export type KeyframeProperty = 'x' | 'y' | 'scale' | 'rotation' | 'opacity' | 'volume';

export interface CameraConfig {
  zoom: number;
  x: number;
  y: number;
  motion: CameraMotion;
  intensity: number;
  keyframes?: {
    zoom?: Keyframe[];
    x?: Keyframe[];
    y?: Keyframe[];
  };
}

export interface TimelineElement {
  id: string;
  instanceId?: string;
  kind: ElementKind;
  assetId?: string;
  name: string;
  x: number;
  y: number;
  scale: number;
  rotation: number;
  opacity: number;
  layer: number;
  start: number;
  end: number;
  expression?: Expression;
  motion?: Motion;
  motionConfig?: MotionConfig;
  text?: string;
  color?: string;
  fontSize?: number;
  align?: 'left' | 'center' | 'right';
  fill?: string;
  boxWidth?: number;
  boxHeight?: number;
  fontFamily?: string;
  letterSpacing?: number;
  lineHeight?: number;
  background?: string;
  padding?: number;
  entryAnimation?: TextAnimation;
  exitAnimation?: TextAnimation;
  stylePreset?: TextStylePreset;
  parentId?: string;
  groupId?: string;
  pivot?: { x: number; y: number };
  anchor?: AnchorBinding;
  locked?: boolean;
  visible?: boolean;
  contentType?: ContentType;
  mediaRole?: MediaLayerRole;
  width?: number;
  height?: number;
  fit?: MediaFit;
  crop?: { top: number; right: number; bottom: number; left: number };
  sourceStart?: number;
  sourceEnd?: number;
  speed?: number;
  volume?: number;
  muted?: boolean;
  freezeFrame?: number;
  proxyQuality?: MediaProxyQuality;
  separatedAudioTrackId?: string;
  transitionIn?: MediaClipTransition;
  keyframes?: {
    x?: Keyframe[];
    y?: Keyframe[];
    scale?: Keyframe[];
    rotation?: Keyframe[];
    opacity?: Keyframe[];
    volume?: Keyframe[];
  };
}

export interface SubtitleCue {
  id: string;
  start: number;
  end: number;
  text: string;
  emphasis?: string;
}

export interface Scene {
  id: string;
  number: number;
  title: string;
  setting: SceneSetting;
  duration: number;
  narration?: string;
  camera: 'wide' | 'medium' | 'close' | 'extreme' | 'detail';
  cameraConfig?: CameraConfig;
  transition: SceneTransition;
  transitionDuration?: number;
  elements: TimelineElement[];
  subtitles: SubtitleCue[];
}

export type SceneTransition = 'cut' | 'fade' | 'slide' | 'wipe' | 'dissolve' | 'fade-black' | 'fade-from-black';

export interface ImportedAsset {
  id: string;
  name: string;
  category: 'image' | 'illustration' | 'texture';
  mimeType: 'image/svg+xml' | 'image/png' | 'image/jpeg' | 'image/webp';
  dataUrl: string;
  storageKey?: string;
  originalFileName?: string;
  sizeBytes?: number;
  sha256?: string;
  width?: number;
  height?: number;
  createdAt: string;
  favorite?: boolean;
}

export type MediaKind = 'video' | 'image' | 'audio';
export type MediaAssetStatus = 'ready' | 'missing' | 'unsupported' | 'processing' | 'error';
export type MediaProcessingOperation = 'inspect' | 'thumbnail' | 'frame' | 'mosaic' | 'extract-audio' | 'convert' | 'proxy' | 'normalize-audio';

export interface MediaAsset {
  id: string;
  name: string;
  kind: MediaKind;
  mimeType: string;
  storageKey: string;
  thumbnailKey?: string;
  thumbnailTime?: number;
  proxyKeys?: { '360p'?: string; '480p'?: string; '720p'?: string };
  originalFileName: string;
  sizeBytes: number;
  containerFormat?: string;
  width?: number;
  height?: number;
  duration?: number;
  fps?: number;
  variableFrameRate?: boolean;
  videoCodec?: string;
  audioCodec?: string;
  bitrate?: number;
  aspectRatio?: string;
  orientation?: 'landscape' | 'portrait' | 'square' | 'unknown';
  rotation?: number;
  hasAudio?: boolean;
  sampleRate?: number;
  audioChannels?: number;
  sha256?: string;
  importedAt: string;
  status: MediaAssetStatus;
  processingState?: 'idle' | 'processing' | 'completed' | 'cancelled' | 'error';
  processingError?: string;
  favorite?: boolean;
  dataUrl?: string;
  recording?: RecordingMetadata;
}

export type RecordingCameraShape = 'rectangle' | 'rounded' | 'square' | 'circle';
export type RecordingAspect = 'vertical' | 'horizontal' | 'square';
export type RecordingCameraFit = 'contain' | 'cover';

export interface RecordingMetadata {
  sessionId: string;
  recordedAt: string;
  composition: 'canvas-pip';
  screen: boolean;
  camera: boolean;
  microphone: boolean;
  systemAudio: boolean;
  width: number;
  height: number;
  fps: number;
  codec?: string;
  cameraShape?: RecordingCameraShape;
  audioTrackCount?: number;
  audioPeak?: number;
  audioRms?: number;
  audioRmsDb?: number;
  audioPeakDb?: number;
  audioNonSilentRatio?: number;
  audioSilent?: boolean;
  audioContextState?: string;
  audioSourceRms?: Record<string, number>;
  droppedFrames?: number;
}

export interface TeleprompterScript {
  id: string;
  name: string;
  text: string;
  classification: 'draft' | 'ready' | 'archived';
  tags?: string[];
  createdAt: string;
  updatedAt: string;
}

export type RecordingTemplateId = 'full-screen' | 'tutorial' | 'monologue-vertical' | 'tech-presentation' | 'poli-acompania' | 'educational' | 'documentary' | 'custom';

export interface RecordingScenePreset {
  id: string;
  name: string;
  template: RecordingTemplateId;
  description: string;
  cameraShape: RecordingCameraShape;
  cameraX: number;
  cameraY: number;
  cameraScale: number;
  showPoli: boolean;
  showTitle: boolean;
  title?: string;
  background: string;
  aspect?: RecordingAspect;
  cameraFit?: RecordingCameraFit;
  cameraZoom?: number;
  cameraCropX?: number;
  cameraCropY?: number;
  cameraFullFrame?: boolean;
  screenVisible?: boolean;
  cameraVisible?: boolean;
  microphoneEnabled?: boolean;
  systemAudio?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Project {
  schemaVersion: ProjectSchemaVersion;
  id: string;
  name: string;
  series: string;
  episode: string;
  description: string;
  format: FormatPreset;
  resolution: Resolution;
  fps: number;
  duration: number;
  scenes: Scene[];
  characters: CharacterAsset[];
  objects: ObjectAsset[];
  assets: ImportedAsset[];
  mediaAssets?: MediaAsset[];
  audioAssets: AudioAsset[];
  voiceProfiles: VoiceProfile[];
  subtitles: SubtitleCue[];
  audioTracks: AudioTrack[];
  audioMix: AudioMixConfig;
  exportConfig: ExportConfig;
  constitutionArticleIds?: string[];
  scriptSource?: string;
  favoriteVoiceIds?: string[];
  teleprompterScripts?: TeleprompterScript[];
  recordingScenes?: RecordingScenePreset[];
  production?: ProductionMetadata;
  status: ProjectStatus;
  createdAt: string;
  updatedAt: string;
}

export interface AudioTrack {
  id: string;
  name: string;
  type: 'voice' | 'music' | 'effect';
  source?: string;
  assetId?: string;
  volume: number;
  start: number;
  end: number;
  speed?: number;
  fadeIn?: number;
  fadeOut?: number;
  pauseBefore?: number;
  pauseAfter?: number;
  clipOffset?: number;
  muted?: boolean;
  solo?: boolean;
  waveform?: number[];
  sourceKind?: AudioAsset['source'];
  characterId?: CharacterId;
  instanceId?: string;
}

export interface MotionConfig {
  intensity?: number;
  speed?: number;
  duration?: number;
  repeat?: number;
}

export type AudioAssetKind = 'voice' | 'recording' | 'music' | 'effect';
export type AudioAssetSource = 'imported' | 'recorded' | 'generated';
export type VoiceProvider = 'local-piper' | 'local-kokoro' | 'openai' | 'elevenlabs' | 'google' | 'custom';

export interface AudioAsset {
  id: string;
  name: string;
  kind: AudioAssetKind;
  mimeType: string;
  dataUrl: string;
  duration?: number;
  sizeBytes?: number;
  createdAt: string;
  source: AudioAssetSource;
  storageKey?: string;
  originalFileName?: string;
  sha256?: string;
  favorite?: boolean;
  waveform?: number[];
  sampleRate?: number;
  peak?: number;
  silent?: boolean;
  text?: string;
  provider?: VoiceProvider;
  jobId?: string;
  voiceId?: string;
  voiceOrigin?: 'model' | 'profile' | 'recording' | 'imported';
  voiceProfileId?: string;
  characterId?: CharacterId;
  instanceId?: string;
}

export interface VoiceProfile {
  id: string;
  name: string;
  provider: VoiceProvider;
  voiceId: string;
  language: string;
  accent?: string;
  speed: number;
  volume: number;
  license: string;
  characterId?: CharacterId;
  sampleAssetId?: string;
  pronunciation?: Record<string, string>;
  processing?: VoiceProcessingConfig;
}

export interface VoiceProcessingConfig {
  normalize?: boolean;
  compression?: number;
  noiseReduction?: number;
}

export interface AudioMixConfig {
  masterVolume: number;
  normalize: boolean;
  ducking: boolean;
  duckingAmount: number;
  maxPeak: number;
}

export interface ExportConfig {
  format: 'mp4' | 'webm';
  includeSubtitles: boolean;
  quality: 'draft' | 'standard' | 'high';
  includeAudio?: boolean;
  subtitleConfig?: SubtitleConfig;
}

export type ProductionStatus = 'idea' | 'scripted' | 'in-production' | 'review' | 'approved' | 'scheduled' | 'published';

export interface LastRenderInfo {
  renderedAt: string;
  variant: 'full' | 'clean' | 'no-voices' | 'preview';
  fileName: string;
  duration?: number;
  verified?: boolean;
}

export interface ProductionMetadata {
  status: ProductionStatus;
  releaseDate?: string;
  platform?: string;
  socialDescription?: string;
  sources?: string[];
  lastRender?: LastRenderInfo;
}

export interface SubtitleConfig {
  showInPreview: boolean;
  burnIn: boolean;
  exportSidecar: boolean;
  maxLines: number;
  fontSize: number;
  position: 'top' | 'center' | 'bottom';
  style: 'dark-box' | 'clean' | 'highlight';
}

export interface ConstitutionArticle {
  id: string;
  articleNumber: number;
  editorialTitle: string;
  literalText: string;
  selectedFragments: Array<{ id: string; text: string; emphasis: string[] }>;
  citizenExplanation: string;
  legalContext: string;
  sourceName: string;
  sourceUrl: string;
  consultedAt: string;
  verificationStatus: 'verified' | 'needs-review' | 'archived';
  modificationNote?: string;
}

export interface SeriesTemplate {
  id: string;
  name: string;
  description: string;
  color: string;
  episodes: number;
  tone: string;
  format?: FormatPreset;
  intro?: string;
  outro?: string;
  characters?: CharacterId[];
  voiceIds?: string[];
  settings?: SceneSetting[];
  palette?: string[];
  typography?: string;
  targetDuration?: number;
  subtitles?: boolean;
  music?: boolean;
  editable?: boolean;
  createdAt?: string;
}
