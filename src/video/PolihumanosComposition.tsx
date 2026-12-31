import { AbsoluteFill, Audio, Img, OffthreadVideo, Sequence, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import type { CSSProperties, ReactNode } from 'react';
import { demoProject } from '../data/demoProject';
import { SceneSvg } from '../components/SceneSvg';
import { evaluateElements } from '../lib/keyframes';
import { getCameraFrame } from '../lib/precision';
import { getCompositionGeometry, logicalToCanvasRect } from '../lib/compositionGeometry';
import { mediaSourceEnd, mediaSourceStart, mediaSpeed } from '../lib/mediaTimeline';
import { activeMediaTransition } from '../lib/mediaTransitions';
import { sceneTransitionFrame } from '../lib/sceneTransitions';
import { audioFadeGainAt } from '../lib/audioTimeline';
import type { MediaAsset, Project } from '../types/project';

export function PolihumanosComposition({ project = demoProject, showSubtitles = true }: { project?: Project; showSubtitles?: boolean }) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const seconds = frame / fps;
  const sceneIndex = project.scenes.findIndex((item, index) => {
    const start = project.scenes.slice(0, index).reduce((sum, previous) => sum + previous.duration, 0);
    return seconds >= start && seconds < start + item.duration;
  });
  const scene = project.scenes[sceneIndex === -1 ? project.scenes.length - 1 : sceneIndex];
  const sceneStart = project.scenes.slice(0, project.scenes.findIndex((item) => item.id === scene.id)).reduce((sum, item) => sum + item.duration, 0);
  const localTime = Math.max(0, Math.min(scene.duration, seconds - sceneStart));
  const isOpening = sceneIndex <= 0;
  const isClosing = sceneIndex === project.scenes.length - 1;
  const transition = sceneTransitionFrame(scene, localTime, isOpening, isClosing, fps);
  const renderSubtitles = showSubtitles && (project.exportConfig.subtitleConfig?.burnIn ?? true);
  const hasMedia = scene.elements.some((element) => element.kind === 'media');
  const mediaReplacesBackdrop = scene.elements.some((element) => element.kind === 'media' && (element.mediaRole === 'main' || element.mediaRole === 'background') && (element.width ?? 0) >= 90 && (element.height ?? 0) >= 150);
  const mediaLayer = hasMedia ? <div style={{ position: 'absolute', inset: 0, zIndex: mediaReplacesBackdrop ? 0 : 20, pointerEvents: 'none' }}><ProjectMedia scene={scene} assets={project.mediaAssets ?? []} sceneStart={sceneStart} fps={fps} resolution={project.resolution} /></div> : null;
  return <AbsoluteFill style={{ backgroundColor: '#0b1016', fontFamily: 'DM Sans, sans-serif' }}><div style={{ position: 'relative', width: '100%', height: '100%', overflow: 'hidden', opacity: transition.opacity, willChange: 'opacity' }}>
    {mediaReplacesBackdrop && mediaLayer}
    <div style={{ position: 'relative', zIndex: 10, width: '100%', height: '100%' }}><SceneSvg scene={scene} compositionResolution={project.resolution} characters={project.characters} objects={project.objects} assets={project.assets} mediaAssets={project.mediaAssets} audioAssets={project.audioAssets} audioTracks={project.audioTracks} globalTime={seconds} time={localTime} fps={fps} showSubtitles={renderSubtitles} subtitleConfig={project.exportConfig.subtitleConfig} renderMediaLayers={false} transparentBackdrop={mediaReplacesBackdrop} contentTransform={transition.transform} contentClipPath={transition.clipPath} /></div>
    {!mediaReplacesBackdrop && mediaLayer}
  </div><ProjectAudio project={project} fps={fps} /></AbsoluteFill>;
}

export function PolihumanosCleanComposition({ project = demoProject }: { project?: Project }) {
  return <PolihumanosComposition project={project} showSubtitles={false} />;
}

function ProjectMedia({ scene, assets, sceneStart, fps, resolution }: { scene: Project['scenes'][number]; assets: MediaAsset[]; sceneStart: number; fps: number; resolution: Project['resolution'] }) {
  const frame = useCurrentFrame();
  const seconds = frame / fps;
  const localTime = Math.max(0, seconds - sceneStart);
  const camera = getCameraFrame(scene, localTime);
  const evaluated = evaluateElements(scene.elements, localTime);
  const mediaTransition = activeMediaTransition(evaluated, localTime, fps);
  const transitionIds = mediaTransition ? new Set([mediaTransition.outgoing.id, mediaTransition.incoming.id]) : undefined;
  const layers = evaluated.filter((element) => element.kind === 'media' && element.visible !== false && (transitionIds?.has(element.id) ? true : localTime >= element.start && localTime <= element.end)).sort((left, right) => left.layer - right.layer);
  return <>{layers.map((element) => {
    const asset = assets.find((candidate) => candidate.id === element.assetId);
    const source = resolveRemotionMediaSource(asset);
    if (!asset || !source) return null;
    const start = Math.max(0, sceneStart + element.start);
    const isOutgoing = mediaTransition?.outgoing.id === element.id;
    const isIncoming = mediaTransition?.incoming.id === element.id;
    const normalEnd = Math.min(sceneStart + scene.duration, Math.max(start + 1 / fps, sceneStart + element.end));
    const normalDurationInFrames = Math.max(1, Math.round((normalEnd - start) * fps));
    const left = element.x * camera.zoom + (50 - 50 * camera.zoom + camera.x);
    const top = element.y * camera.zoom + (89 - 89 * camera.zoom + camera.y);
    const width = (element.width ?? 72) * element.scale * camera.zoom;
    const height = (element.height ?? 72) * element.scale * camera.zoom;
    const geometry = getCompositionGeometry(resolution);
    const mediaRect = logicalToCanvasRect({ x: left - width / 2, y: top - height / 2, width, height }, geometry);
    const transitionOpacity = isIncoming ? mediaTransition?.incomingOpacity ?? 1 : isOutgoing ? mediaTransition?.outgoingOpacity ?? 1 : 1;
    const style: CSSProperties = { position: 'absolute', left: `${(mediaRect.x / geometry.canvasWidth) * 100}%`, top: `${(mediaRect.y / geometry.canvasHeight) * 100}%`, width: `${(mediaRect.width / geometry.canvasWidth) * 100}%`, height: `${(mediaRect.height / geometry.canvasHeight) * 100}%`, transform: `rotate(${element.rotation}deg)`, transformOrigin: 'center center', objectFit: element.fit ?? 'contain', opacity: element.opacity * transitionOpacity, zIndex: element.layer, overflow: 'hidden', backgroundColor: '#0b1016' };
    const sourceStart = Math.round(mediaSourceStart(element, asset) * fps);
    const sourceEnd = Math.max(sourceStart + 1, Math.round(mediaSourceEnd(element, asset) * fps));
    const mediaNode = (trimBefore = sourceStart, endAt = sourceEnd): ReactNode => asset.kind === 'image'
      ? <Img src={source} style={{ width: '100%', height: '100%', objectFit: element.fit ?? 'contain' }} />
      : asset.kind === 'video'
        ? <OffthreadVideo src={source} trimBefore={trimBefore} endAt={endAt} playbackRate={mediaSpeed(element)} muted={element.muted ?? false} volume={element.volume ?? 1} style={{ width: '100%', height: '100%', objectFit: element.fit ?? 'contain' }} />
        : null;
    const normalSequence = <Sequence key={`${element.id}:normal`} from={Math.round(start * fps)} durationInFrames={normalDurationInFrames} name={`media-${element.name}`}><div style={style}>{mediaNode()}</div></Sequence>;
    if (!isOutgoing || !mediaTransition) return normalSequence;
    const tailDurationInFrames = Math.max(1, Math.round(mediaTransition.duration * fps));
    const tailTrimBefore = Math.max(sourceStart, sourceEnd - Math.max(1, Math.round(mediaSpeed(element))));
    const tailStyle: CSSProperties = { ...style, opacity: element.opacity * mediaTransition.outgoingOpacity };
    const tailSequence = <Sequence key={`${element.id}:dissolve-tail`} from={Math.round((sceneStart + element.end) * fps)} durationInFrames={tailDurationInFrames} freeze={0} name={`media-${element.name}-dissolve-tail`}><div style={tailStyle}>{mediaNode(tailTrimBefore, sourceEnd)}</div></Sequence>;
    return [normalSequence, tailSequence];
  })}</>;
}

function resolveRemotionMediaSource(asset: MediaAsset | undefined): string | undefined {
  const source = asset?.dataUrl;
  if (!source || source.startsWith('media://')) return undefined;
  if (source.startsWith('data:') || source.startsWith('http://') || source.startsWith('https://') || source.startsWith('file:') || /^[A-Za-z]:[\\/]/.test(source) || source.startsWith('/')) return source;
  return staticFile(source);
}

function ProjectAudio({ project, fps }: { project: Project; fps: number }) {
  if (project.exportConfig.includeAudio === false) return null;
  const mix = project.audioMix ?? { masterVolume: 1, normalize: true, ducking: true, duckingAmount: .35, maxPeak: .98 };
  const assets = new Map(project.audioAssets.map((asset) => [asset.id, asset]));
  const soloTracks = project.audioTracks.filter((track) => track.solo && !track.muted);
  const voiceTracks = project.audioTracks.filter((track) => track.type === 'voice' && !track.muted);
  return <>{project.audioTracks.filter((track) => !track.muted && (!soloTracks.length || track.solo)).map((track) => {
    const rawSource = track.source ?? (track.assetId ? assets.get(track.assetId)?.dataUrl : undefined);
    const source = resolveRemotionSource(rawSource);
    if (!source) return null;
    const start = Math.max(0, track.start);
    const end = Math.max(start + 1 / fps, Math.min(project.duration, track.end));
    const durationInFrames = Math.max(1, Math.round((end - start) * fps));
    const asset = track.assetId ? assets.get(track.assetId) : undefined;
    return <Sequence key={track.id} from={Math.round(start * fps)} durationInFrames={durationInFrames} name={`audio-${track.name}`}><Audio src={source} playbackRate={track.speed ?? 1} volume={(frame) => {
      const elapsed = frame / fps;
      const globalTime = start + elapsed;
      const ducked = mix.ducking && track.type !== 'voice' && voiceTracks.some((voice) => globalTime >= voice.start && globalTime <= voice.end) ? 1 - mix.duckingAmount : 1;
      const normalizeGain = mix.normalize && asset?.peak && asset.peak > 0 ? Math.min(1, mix.maxPeak / asset.peak) : 1;
      return Math.max(0, Math.min(1, mix.masterVolume * (track.volume ?? 1) * audioFadeGainAt(track, elapsed) * ducked * normalizeGain));
    }} /></Sequence>;
  })}</>;
}

function resolveRemotionSource(source: string | undefined): string | undefined {
  if (!source || source.startsWith('media://')) return undefined;
  if (source.startsWith('data:') || source.startsWith('http://') || source.startsWith('https://') || source.startsWith('file:') || /^[A-Za-z]:[\\/]/.test(source) || source.startsWith('/')) return source;
  return staticFile(source);
}
