import { useEffect, useRef, useState } from 'react';
import type { MouseEvent as ReactMouseEvent, PointerEvent as ReactPointerEvent } from 'react';
import { article23 } from '../data/constitution';
import { sceneSettings } from '../data/library';
import { resolveAnchors } from '../lib/anchors';
import { evaluateElements } from '../lib/keyframes';
import { characterAmplitude } from '../lib/lipSync';
import { mediaSourceTimeAt } from '../lib/mediaTimeline';
import { activeMediaTransition } from '../lib/mediaTransitions';
import { getCompositionGeometry, type CompositionGeometry } from '../lib/compositionGeometry';
import { cameraTransform as cameraTransformString, elementLocalBounds, elementTransform, getCameraFrame, isBoundsOutsideScene, screenDeltaToScene, screenToLogicalPoint, type CameraFrame, type Point } from '../lib/precision';
import { fitSubtitleLayout } from '../lib/subtitleTiming';
import { fitTextSize, normalizeText, wrapText } from '../lib/typography';
import type { AudioAsset, AudioTrack, CharacterAsset, ImportedAsset, MediaAsset, ObjectAsset, Resolution, Scene, SceneSetting, SubtitleConfig, SubtitleCue, TextAnimation, TimelineElement } from '../types/project';
import { CharacterSvg } from './CharacterSvg';

interface SceneSvgProps {
  scene: Scene;
  characters: CharacterAsset[];
  objects: ObjectAsset[];
  assets?: ImportedAsset[];
  mediaAssets?: MediaAsset[];
  mediaSources?: Record<string, string>;
  audioAssets?: AudioAsset[];
  audioTracks?: AudioTrack[];
  globalTime?: number;
  lipSyncSensitivity?: number;
  time: number;
  selectedElementId?: string | null;
  selectedElementIds?: string[];
  editingTextId?: string | null;
  onSelectElement?: (id: string | null, additive?: boolean) => void;
  onEditText?: (id: string) => void;
  onContextMenuElement?: (id: string, event: ReactMouseEvent<SVGElement>) => void;
  onCommitText?: (id: string, text: string) => void;
  onCancelText?: () => void;
  onMoveElement?: (id: string, dx: number, dy: number) => void;
  onScaleElement?: (id: string, scale: number) => void;
  onRotateElement?: (id: string, rotation: number) => void;
  onTransformStart?: (id: string) => void;
  onTransformEnd?: () => void;
  showSubtitles?: boolean;
  subtitleConfig?: SubtitleConfig;
  editorMode?: boolean;
  playing?: boolean;
  renderMediaLayers?: boolean;
  transparentBackdrop?: boolean;
  showPrecisionDebug?: boolean;
  onBoxSelect?: (ids: string[], additive?: boolean) => void;
  contentTransform?: string;
  contentClipPath?: string;
  contentOpacity?: number;
  compositionResolution?: Resolution;
  fps?: number;
}

const defaultSubtitleConfig: SubtitleConfig = { showInPreview: true, burnIn: true, exportSidecar: true, maxLines: 2, fontSize: 3.8, position: 'bottom', style: 'dark-box' };

export function SceneSvg({ scene, characters, objects, assets = [], mediaAssets = [], mediaSources = {}, audioAssets = [], audioTracks = [], time, globalTime = time, lipSyncSensitivity = 1, selectedElementId, selectedElementIds, editingTextId, onSelectElement, onEditText, onContextMenuElement, onCommitText, onCancelText, onMoveElement, onScaleElement, onRotateElement, onTransformStart, onTransformEnd, showSubtitles = false, subtitleConfig = defaultSubtitleConfig, editorMode = false, playing = false, renderMediaLayers = true, transparentBackdrop = false, showPrecisionDebug = false, onBoxSelect, contentTransform, contentClipPath, contentOpacity, compositionResolution, fps = 30 }: SceneSvgProps) {
  const [selectionBox, setSelectionBox] = useState<{ start: Point; current: Point } | null>(null);
  const selectionRef = useRef<{ svg: SVGSVGElement; startClient: Point; additive: boolean } | null>(null);
  const animatedElements = evaluateElements(scene.elements, time);
  const resolved = resolveAnchors(animatedElements);
  const mediaTransition = activeMediaTransition(resolved, time, fps);
  const transitionIds = mediaTransition ? new Set([mediaTransition.outgoing.id, mediaTransition.incoming.id]) : undefined;
  const visible = resolved.filter((element) => element.visible !== false && (element.kind === 'media' && transitionIds?.has(element.id) ? true : time >= element.start && time <= element.end));
  const activeText = visible.filter((element) => element.kind === 'text').map((element) => normalizeText(element.text ?? ''));
  const subtitle = showSubtitles && subtitleConfig.showInPreview
    ? scene.subtitles.find((cue) => time >= cue.start && time <= cue.end && !activeText.some((text) => text && text === normalizeText(cue.text)))
    : undefined;
  const sorted = visible.filter((element) => renderMediaLayers || element.kind !== 'media').slice().sort((a, b) => a.layer - b.layer);
  const camera = getCameraFrame(scene, time);
  const composition = getCompositionGeometry(compositionResolution);
  const keepsBackdropFixed = Boolean((contentTransform || contentClipPath) && !transparentBackdrop);
  const selection = selectedElementIds ?? (selectedElementId ? [selectedElementId] : []);
  const selected = visible.filter((element) => selection.includes(element.id));

  const startBackgroundSelection = (event: ReactPointerEvent<SVGSVGElement>) => {
    const target = event.target as Element;
    if (target.closest('[data-element-id], [data-handle-for], [data-scene-overlay]')) return;
    if (!editorMode || event.button !== 0) {
      onSelectElement?.(null);
      return;
    }
    const svg = event.currentTarget;
    const start = screenToLogicalPoint(svg, event.clientX, event.clientY, composition);
    selectionRef.current = { svg, startClient: { x: event.clientX, y: event.clientY }, additive: event.shiftKey || event.metaKey || event.ctrlKey };
    setSelectionBox({ start, current: start });
    event.preventDefault();
    const handleMove = (moveEvent: PointerEvent) => {
      const active = selectionRef.current;
      if (!active) return;
      setSelectionBox({ start, current: screenToLogicalPoint(active.svg, moveEvent.clientX, moveEvent.clientY, composition) });
    };
    const handleUp = (upEvent: PointerEvent) => {
      const active = selectionRef.current;
      selectionRef.current = null;
      setSelectionBox(null);
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
      if (!active) return;
      const distance = Math.hypot(upEvent.clientX - active.startClient.x, upEvent.clientY - active.startClient.y);
      if (distance < 5) {
        onSelectElement?.(null);
        return;
      }
      const left = Math.min(active.startClient.x, upEvent.clientX);
      const right = Math.max(active.startClient.x, upEvent.clientX);
      const top = Math.min(active.startClient.y, upEvent.clientY);
      const bottom = Math.max(active.startClient.y, upEvent.clientY);
      const ids = Array.from(active.svg.querySelectorAll<SVGGElement>('[data-element-id]')).flatMap((node) => {
        const rect = node.getBoundingClientRect();
        const overlaps = rect.right >= left && rect.left <= right && rect.bottom >= top && rect.top <= bottom;
        return overlaps && node.dataset.elementId ? [node.dataset.elementId] : [];
      });
      onBoxSelect?.(Array.from(new Set(ids)), active.additive);
    };
    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp, { once: true });
  };

  return (
    <svg className="scene-art" viewBox={`0 0 ${composition.canvasWidth} ${composition.canvasHeight}`} preserveAspectRatio="xMidYMid meet" role="img" aria-label={`Previsualización de ${scene.title}`} style={contentOpacity === undefined ? undefined : { opacity: contentOpacity }} onPointerDown={startBackgroundSelection} onContextMenu={(event) => { const target = (event.target as Element).closest('[data-element-id], [data-handle-for]'); const id = target?.getAttribute('data-element-id') ?? target?.getAttribute('data-handle-for'); if (id) { event.preventDefault(); onContextMenuElement?.(id, event); } }}>
      <g transform={composition.logicalTransform}>
      {keepsBackdropFixed && <g transform={cameraTransformString(camera)}><SettingBackdrop setting={scene.setting} /></g>}
      <g transform={contentTransform} style={contentClipPath ? { clipPath: contentClipPath } : undefined}>
        <g transform={cameraTransformString(camera)}>
          {!transparentBackdrop && !keepsBackdropFixed && <SettingBackdrop setting={scene.setting} />}
          <g opacity=".48"><path d="M0 151h100" stroke="rgba(255,255,255,.13)" /><path d="M0 154h100" stroke="rgba(0,0,0,.23)" /></g>
          {sorted.filter((item) => renderMediaLayers || item.kind !== 'media').map((item) => <SceneElement key={item.id} element={item} character={characters.find((candidate) => candidate.id === item.assetId)} characters={characters} objects={objects} assets={assets} mediaAssets={mediaAssets} mediaSources={mediaSources} time={mediaTransition?.outgoing.id === item.id ? mediaTransition.outgoingTime : time} playing={mediaTransition?.outgoing.id === item.id ? false : playing} mediaTransitionOpacity={mediaTransition?.incoming.id === item.id ? mediaTransition.incomingOpacity : mediaTransition?.outgoing.id === item.id ? mediaTransition.outgoingOpacity : 1} camera={camera} composition={composition} audioAmplitude={item.kind === 'character' ? characterAmplitude(item, audioTracks, audioAssets, globalTime, lipSyncSensitivity) : 0} selected={selection.includes(item.id)} editing={editingTextId === item.id} editorMode={editorMode} onSelect={(additive) => onSelectElement?.(item.id, additive)} onEdit={() => onEditText?.(item.id)} onContextMenu={(event) => { event.preventDefault(); onContextMenuElement?.(item.id, event); }} onCommitText={(text) => onCommitText?.(item.id, text)} onCancelText={() => onCancelText?.()} onMove={(dx, dy) => onMoveElement?.(item.id, dx, dy)} onTransformStart={() => onTransformStart?.(item.id)} onTransformEnd={onTransformEnd} />)}
          {editorMode && selected.map((element) => <SelectionHandles key={`handles-${element.id}`} element={element} character={characters.find((candidate) => candidate.id === element.assetId)} camera={camera} composition={composition} onScale={(scale) => onScaleElement?.(element.id, scale)} onRotate={(rotation) => onRotateElement?.(element.id, rotation)} onTransformStart={() => onTransformStart?.(element.id)} onTransformEnd={onTransformEnd} />)}
          {editorMode && showPrecisionDebug && sorted.map((element) => <PrecisionDebugOverlay key={`debug-${element.id}`} element={element} character={characters.find((candidate) => candidate.id === element.assetId)} />)}
        </g>
      </g>
      {selectionBox && <rect className="selection-box" x={Math.min(selectionBox.start.x, selectionBox.current.x)} y={Math.min(selectionBox.start.y, selectionBox.current.y)} width={Math.abs(selectionBox.current.x - selectionBox.start.x)} height={Math.abs(selectionBox.current.y - selectionBox.start.y)} />}
      {subtitle && <SubtitleBubble cue={subtitle} config={subtitleConfig} />}
      <g opacity=".6" data-scene-overlay><text x="5" y="171" fill="rgba(255,255,255,.55)" fontSize="2.1" fontFamily="DM Mono, monospace" letterSpacing=".12em">POLIHUMANOS · STUDIO</text></g>
      </g>
    </svg>
  );
}

function SceneElement({ element, character, characters, objects, assets, mediaAssets, mediaSources, time, playing, mediaTransitionOpacity = 1, camera, composition, audioAmplitude, selected, editing, editorMode, onSelect, onEdit, onContextMenu, onCommitText, onCancelText, onMove, onTransformStart, onTransformEnd }: { element: TimelineElement; character?: CharacterAsset; characters: CharacterAsset[]; objects: ObjectAsset[]; assets: ImportedAsset[]; mediaAssets: MediaAsset[]; mediaSources: Record<string, string>; time: number; playing: boolean; mediaTransitionOpacity?: number; camera: CameraFrame; composition: CompositionGeometry; audioAmplitude: number; selected: boolean; editing: boolean; editorMode: boolean; onSelect: (additive: boolean) => void; onEdit: () => void; onContextMenu: (event: ReactMouseEvent<SVGGElement>) => void; onCommitText: (text: string) => void; onCancelText: () => void; onMove: (dx: number, dy: number) => void; onTransformStart: () => void; onTransformEnd?: () => void }) {
  const transform = elementTransform(element, character);
  const handlePointerDown = (event: ReactPointerEvent<SVGGElement>) => {
    onSelect(event.shiftKey || event.metaKey || event.ctrlKey);
    if (event.button !== 0) return;
    if (!editorMode || element.locked || !event.currentTarget.ownerSVGElement) return;
    event.stopPropagation();
    event.preventDefault();
    const svg = event.currentTarget.ownerSVGElement;
    onTransformStart();
    let last = { x: event.clientX, y: event.clientY };
    const onPointerMove = (moveEvent: PointerEvent) => {
      const delta = screenDeltaToScene(svg, camera, last, { x: moveEvent.clientX, y: moveEvent.clientY }, composition);
      onMove(delta.x, delta.y);
      last = { x: moveEvent.clientX, y: moveEvent.clientY };
    };
    const onPointerUp = () => { window.removeEventListener('pointermove', onPointerMove); window.removeEventListener('pointerup', onPointerUp); onTransformEnd?.(); };
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp, { once: true });
  };
  const common = { opacity: element.opacity * mediaTransitionOpacity, onPointerDown: handlePointerDown, onContextMenu, onDoubleClick: onEdit, 'data-element-id': element.id, 'data-instance-id': element.instanceId ?? element.id, style: { cursor: editorMode && !element.locked ? 'move' : 'pointer' as const } };
  if (element.kind === 'text') return <g transform={transform} {...common} className={selected ? 'selected-outline' : undefined}><TextElement element={element} time={time} editing={editing} onCommit={onCommitText} onCancel={onCancelText} /></g>;
  if (element.kind === 'character') {
    const asset = characters.find((character) => character.id === element.assetId);
    const characterTransform = elementTransform(element, asset);
    return <g transform={characterTransform} {...common} className={selected ? 'selected-outline' : undefined}>{asset ? <CharacterSvg character={asset} expression={element.expression} motion={element.motion} motionConfig={element.motionConfig} audioAmplitude={audioAmplitude} time={time} /> : <MissingAssetSvg label={`Personaje desconocido · ${element.assetId ?? 'sin assetId'}`} />}</g>;
  }
  if (element.kind === 'object') {
    const asset = objects.find((object) => object.id === element.assetId);
    const imported = assets.find((item) => item.id === element.assetId);
    return <g transform={transform} {...common} className={selected ? 'selected-outline' : undefined}>{asset ? <ObjectSvg id={asset.id} accent={asset.accent} time={time} text={element.text} /> : imported ? <ImportedAssetSvg asset={imported} /> : <MissingAssetSvg label={`Recurso desconocido · ${element.assetId ?? 'sin assetId'}`} />}</g>;
  }
  if (element.kind === 'media') {
    const asset = mediaAssets.find((candidate) => candidate.id === element.assetId);
    const sourceKey = element.assetId && element.proxyQuality && !['auto', 'original'].includes(element.proxyQuality) ? `${element.assetId}:${element.proxyQuality}` : element.assetId;
    const source = sourceKey ? mediaSources[sourceKey] : undefined;
    return <g transform={transform} {...common} className={selected ? 'selected-outline' : undefined}>{asset ? <MediaLayerSvg element={element} asset={asset} source={source} time={time} playing={playing} /> : <MissingAssetSvg label={`Media desconocido · ${element.assetId ?? 'sin assetId'}`} />}</g>;
  }
  const shapeWidth = element.width ?? element.boxWidth ?? 20;
  const shapeHeight = element.height ?? element.boxHeight ?? 20;
  return <g transform={transform} {...common} className={selected ? 'selected-outline' : undefined}><rect x={-shapeWidth / 2} y={-shapeHeight / 2} width={shapeWidth} height={shapeHeight} rx={Math.min(3, shapeHeight / 4)} fill={element.fill ?? '#10b981'} /></g>;
}

function MediaLayerSvg({ element, asset, source, time, playing }: { element: TimelineElement; asset: MediaAsset; source?: string; time: number; playing: boolean }) {
  const width = element.width ?? 72;
  const height = element.height ?? 72;
  const videoRef = useRef<HTMLVideoElement | null>(null);
  useEffect(() => {
    const video = videoRef.current;
    if (!video || asset.kind !== 'video' || !source) return;
    const nextTime = mediaSourceTimeAt(element, time, asset);
    if (Math.abs(video.currentTime - nextTime) > .08) video.currentTime = nextTime;
    video.volume = Math.max(0, Math.min(1, element.volume ?? 1));
    video.muted = element.muted ?? false;
    if (playing && element.freezeFrame === undefined) void video.play().catch(() => undefined);
    else video.pause();
  }, [asset, element, playing, source, time]);
  if (!source) return <MissingAssetSvg label={`${asset.name} · falta referencia local`} />;
  if (asset.kind === 'image') return <image href={source} x={-width / 2} y={-height / 2} width={width} height={height} preserveAspectRatio={element.fit === 'fill' ? 'none' : element.fit === 'cover' ? 'xMidYMid slice' : 'xMidYMid meet'} aria-label={asset.name} />;
  if (asset.kind !== 'video') return <MissingAssetSvg label={`${asset.name} · no es una capa visual`} />;
  return <foreignObject x={-width / 2} y={-height / 2} width={width} height={height}><div className="scene-media-foreign-object"><video ref={videoRef} src={source} playsInline preload="metadata" style={{ objectFit: element.fit ?? 'contain' }} aria-label={asset.name} /></div></foreignObject>;
}

function MissingAssetSvg({ label }: { label: string }) {
  return <g transform="translate(-18 -12)"><rect width="36" height="24" rx="3" fill="#351d2a" stroke="#fb7185" strokeWidth="1" strokeDasharray="2 1" /><path d="M-5-4l10 8M5-4L-5 4" stroke="#fb7185" strokeWidth="1.5" /><text x="0" y="18" textAnchor="middle" fill="#fecdd3" fontSize="2.6" fontFamily="DM Mono, monospace">{label.slice(0, 27)}</text></g>;
}

function ImportedAssetSvg({ asset }: { asset: ImportedAsset }) {
  return <image href={asset.dataUrl} x="-20" y="-20" width="40" height="40" preserveAspectRatio="xMidYMid meet" aria-label={asset.name} />;
}

function textDimensions(element: TimelineElement) {
  const fontSize = element.fontSize ?? 4;
  const lineHeight = element.lineHeight ?? 1.18;
  const padding = element.padding ?? 2;
  const width = element.boxWidth ?? 72;
  const maxChars = Math.max(8, Math.floor((width - padding * 2) / Math.max(fontSize * .52, .5)));
  const lines = (element.text ?? '').split('\n').flatMap((line) => wrapText(line, maxChars));
  const height = element.boxHeight ?? Math.max(8, lines.length * fontSize * lineHeight + padding * 2);
  return { width, height, fontSize, lineHeight, padding, maxChars, lines };
}

function animationTransform(animation: TextAnimation | undefined, progress: number, exit: boolean): { transform: string; opacity: number } {
  const amount = exit ? 1 - progress : progress;
  if (animation === 'fade') return { transform: '', opacity: amount };
  if (animation === 'slide-up') return { transform: `translate(0 ${3 * (1 - amount)})`, opacity: Math.min(1, amount + .1) };
  if (animation === 'slide-left') return { transform: `translate(${4 * (1 - amount)} 0)`, opacity: Math.min(1, amount + .1) };
  if (animation === 'pop') return { transform: `scale(${.9 + amount * .1})`, opacity: Math.min(1, amount + .1) };
  return { transform: '', opacity: 1 };
}

function TextElement({ element, time, editing, onCommit, onCancel }: { element: TimelineElement; time: number; editing: boolean; onCommit: (text: string) => void; onCancel: () => void }) {
  const { width, height, fontSize, lineHeight, padding, maxChars, lines } = textDimensions(element);
  const entering = element.entryAnimation && time - element.start < .35;
  const exiting = element.exitAnimation && element.end - time < .35;
  const animation = entering ? animationTransform(element.entryAnimation, Math.max(0, (time - element.start) / .35), false) : exiting ? animationTransform(element.exitAnimation, Math.max(0, (element.end - time) / .35), true) : { transform: '', opacity: 1 };
  const preset = element.stylePreset ?? 'plain';
  const fontWeight = preset === 'headline' || preset === 'highlight' ? 800 : preset === 'label' || preset === 'caption' ? 700 : 600;
  const fill = element.color ?? '#f8fafc';
  const textX = element.align === 'left' ? -width / 2 + padding : element.align === 'right' ? width / 2 - padding : 0;
  const textAnchor = element.align === 'left' ? 'start' : element.align === 'right' ? 'end' : 'middle';
  const background = element.background && element.background !== 'transparent' ? element.background : undefined;
  const editorText = element.text ?? '';
  return <g transform={animation.transform} opacity={animation.opacity} data-text-element={element.id}>
    {background && <rect x={-width / 2} y={-height / 2} width={width} height={height} rx="2.4" fill={background} opacity=".88" stroke="rgba(255,255,255,.18)" strokeWidth=".35" />}
    <g textAnchor={textAnchor}>{lines.map((line, index) => <text key={`${element.id}-${index}`} x={textX} y={-height / 2 + padding + fontSize + index * fontSize * lineHeight} fill={fill} fontSize={fitTextSize(line, fontSize, maxChars)} fontFamily={element.fontFamily ?? 'Space Grotesk, sans-serif'} fontWeight={fontWeight} letterSpacing={element.letterSpacing ?? 0} style={{ paintOrder: 'stroke', stroke: preset === 'caption' ? 'rgba(4, 12, 17, .7)' : 'rgba(4, 12, 17, .58)', strokeWidth: '.6px' }}>{line}</text>)}</g>
    {editing && <foreignObject className="canvas-inline-editor" x={-width / 2} y={-height / 2} width={width} height={height}><div className="canvas-inline-editor-shell"><textarea autoFocus defaultValue={editorText} onBlur={(event) => onCommit(event.currentTarget.value)} onKeyDown={(event) => { if (event.key === 'Escape') { event.preventDefault(); onCancel(); } if ((event.key === 'Enter' && (event.ctrlKey || event.metaKey))) { event.preventDefault(); onCommit(event.currentTarget.value); } }} /></div></foreignObject>}
  </g>;
}

function SelectionHandles({ element, character, camera, composition, onScale, onRotate, onTransformStart, onTransformEnd }: { element: TimelineElement; character?: CharacterAsset; camera: CameraFrame; composition: CompositionGeometry; onScale: (scale: number) => void; onRotate: (rotation: number) => void; onTransformStart: () => void; onTransformEnd?: () => void }) {
  const base = textDimensions(element);
  const bounds = elementLocalBounds(element, character, base);
  const transform = elementTransform(element, character);
  const scalePerUnit = bounds.renderScale;
  const startScale = (event: ReactPointerEvent<SVGCircleElement>) => {
    event.stopPropagation();
    event.preventDefault();
    const svg = event.currentTarget.ownerSVGElement;
    if (!svg) return;
    onTransformStart();
    const start = { x: event.clientX, y: event.clientY };
    const onMove = (moveEvent: PointerEvent) => {
      const delta = screenDeltaToScene(svg, camera, start, { x: moveEvent.clientX, y: moveEvent.clientY }, composition);
      onScale(Math.max(.35, Math.min(3.5, element.scale + delta.y / Math.max(bounds.height * scalePerUnit, 8))));
    };
    const onUp = () => { window.removeEventListener('pointermove', onMove); window.removeEventListener('pointerup', onUp); onTransformEnd?.(); };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp, { once: true });
  };
  const startRotate = (event: ReactPointerEvent<SVGCircleElement>) => {
    event.stopPropagation();
    event.preventDefault();
    const svg = event.currentTarget.ownerSVGElement;
    if (!svg) return;
    onTransformStart();
    const start = { x: event.clientX, y: event.clientY };
    const onMove = (moveEvent: PointerEvent) => {
      const delta = screenDeltaToScene(svg, camera, start, { x: moveEvent.clientX, y: moveEvent.clientY }, composition);
      onRotate(element.rotation + delta.x * 2.2);
    };
    const onUp = () => { window.removeEventListener('pointermove', onMove); window.removeEventListener('pointerup', onUp); onTransformEnd?.(); };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp, { once: true });
  };
  return <g className="transform-controls" data-handle-for={element.id} transform={transform}>
    <rect x={bounds.x} y={bounds.y} width={bounds.width} height={bounds.height} fill="rgba(52,211,153,.04)" stroke="#34d399" strokeDasharray="1.5 1" strokeWidth={.55 / Math.max(.1, element.scale * scalePerUnit)} pointerEvents="none" />
    <line x1={bounds.x + bounds.width / 2} y1={bounds.y} x2={bounds.x + bounds.width / 2} y2={bounds.y - 12 / Math.max(.1, element.scale * scalePerUnit)} stroke="#34d399" strokeWidth={.55 / Math.max(.1, element.scale * scalePerUnit)} pointerEvents="none" />
    <circle className="rotate-handle" cx={bounds.x + bounds.width / 2} cy={bounds.y - 15 / Math.max(.1, element.scale * scalePerUnit)} r={2.4 / Math.max(.1, element.scale * scalePerUnit)} fill="#eab308" onPointerDown={startRotate} />
    <circle className="scale-handle" cx={bounds.x + bounds.width} cy={bounds.y + bounds.height} r={2.4 / Math.max(.1, element.scale * scalePerUnit)} fill="#34d399" onPointerDown={startScale} />
    <circle className="scale-handle" cx={bounds.x} cy={bounds.y} r={2 / Math.max(.1, element.scale * scalePerUnit)} fill="#34d399" onPointerDown={startScale} />
    <circle className="scale-handle" cx={bounds.x + bounds.width} cy={bounds.y} r={2 / Math.max(.1, element.scale * scalePerUnit)} fill="#34d399" onPointerDown={startScale} />
    <circle className="scale-handle" cx={bounds.x} cy={bounds.y + bounds.height} r={2 / Math.max(.1, element.scale * scalePerUnit)} fill="#34d399" onPointerDown={startScale} />
    <circle className="pivot-handle" cx={element.kind === 'character' ? 60 : 0} cy={element.kind === 'character' ? 169 : 0} r={1.8 / Math.max(.1, element.scale * scalePerUnit)} fill="#f8fafc" stroke="#101c30" strokeWidth={.5 / Math.max(.1, element.scale * scalePerUnit)} pointerEvents="none" />
  </g>;
}

function PrecisionDebugOverlay({ element, character }: { element: TimelineElement; character?: CharacterAsset }) {
  const bounds = elementLocalBounds(element, character, textDimensions(element));
  const outside = isBoundsOutsideScene(element, bounds, character);
  const label = `${element.id.slice(0, 14)} · ${element.x.toFixed(1)},${element.y.toFixed(1)}${outside ? ' · FUERA' : ''}`;
  return <g className={`precision-debug ${outside ? 'out-of-bounds' : ''}`} transform={elementTransform(element, character)} pointerEvents="none">
    <rect x={bounds.x} y={bounds.y} width={bounds.width} height={bounds.height} fill="none" stroke={outside ? '#fb7185' : '#67e8f9'} strokeDasharray="1 1" strokeWidth={.55 / Math.max(.1, element.scale * bounds.renderScale)} />
    <path d="M-2 0h4M0-2v4" transform={element.kind === 'character' ? 'translate(60 169)' : undefined} stroke={outside ? '#fb7185' : '#67e8f9'} strokeWidth={.7 / Math.max(.1, element.scale * bounds.renderScale)} />
    <text x={bounds.x} y={bounds.y - 2 / Math.max(.1, element.scale * bounds.renderScale)} fill={outside ? '#fecdd3' : '#cffafe'} fontSize={3 / Math.max(.1, element.scale * bounds.renderScale)} fontFamily="DM Mono, monospace">{label}</text>
  </g>;
}

function ObjectSvg({ id, accent, time, text }: { id: string; accent: string; time: number; text?: string }) {
  if (id === 'desk') return <g><rect x="-24" y="-3" width="48" height="4" rx="2" fill="#8b5e3c" /><path d="M-20 1l-3 25M20 1l3 25" stroke="#5a3d2b" strokeWidth="3" strokeLinecap="round" /><rect x="-17" y="-8" width="12" height="5" rx="1" fill="#b68159" /></g>;
  if (id === 'papers') return <g transform={`rotate(${Math.sin(time * 1.6) * 2})`}><rect x="-13" y="-17" width="25" height="30" rx="1" fill="#e9eef1" stroke="#9db0b8" strokeWidth=".8" /><rect x="-10" y="-13" width="21" height="30" rx="1" fill="#f8fafc" stroke="#b9c7cd" strokeWidth=".8" /><path d="M-7-8h15M-7-4h11M-7 0h13M-7 4h8" stroke="#95a6ae" strokeWidth="1" /></g>;
  if (id === 'clock') return <g><circle r="15" fill="#15222b" stroke={accent} strokeWidth="2" /><circle r="11" fill="#f7fbfa" /><path d="M0 0V-7M0 0l6 4" stroke="#22313b" strokeWidth="1.7" strokeLinecap="round" /><circle r="1.7" fill="#10b981" /><text x="0" y="7" textAnchor="middle" fill="#59737d" fontSize="3" fontFamily="DM Mono, monospace">ESPERA</text></g>;
  if (id === 'calendar') return <g transform={`rotate(${Math.sin(time * 1.3) * 3})`}><rect x="-14" y="-16" width="28" height="31" rx="2" fill="#f8fafc" stroke="#ccd9df" /><rect x="-14" y="-16" width="28" height="8" rx="2" fill="#ef4444" /><path d="M-7-19v7M7-19v7" stroke="#f8fafc" strokeWidth="3" strokeLinecap="round" /><text x="0" y="-10" textAnchor="middle" fill="#fff" fontSize="4" fontFamily="DM Mono, monospace">HOY</text><text x="0" y="7" textAnchor="middle" fill="#24313a" fontSize="12" fontWeight="700" fontFamily="Space Grotesk, sans-serif">30</text></g>;
  if (id === 'constitution') return <ConstitutionBook />;
  if (id === 'book') return <g><path d="M-22 18V-16q11-5 22 3v34q-11-8-22-3zM22 18V-16q-11-5-22 3v34q11-8 22-3z" fill={accent} stroke="#d5e1e6" strokeWidth="1" /><path d="M0-13v39" stroke="#d5e1e6" /><path d="M-16-9h9M-16-4h9M7-9h9M7-4h9" stroke="#fff" strokeWidth="1.2" opacity=".75" /></g>;
  if (id === 'laptop') return <g><rect x="-20" y="-16" width="40" height="27" rx="2" fill="#293e4b" stroke="#8ca7b5" strokeWidth="1.5" /><rect x="-16" y="-12" width="32" height="19" fill="#10252f" /><path d="M-26 12h52l-4 5h-44z" fill="#738a94" /></g>;
  if (id === 'chart') return <g><path d="M-24 18V-20M-24 18H26" stroke="#b4cbd2" strokeWidth="1.5" /><rect x="-17" y="3" width="6" height="15" fill="#10b981" /><rect x="-7" y="-5" width="6" height="23" fill="#2563eb" /><rect x="3" y="-12" width="6" height="30" fill="#eab308" /><rect x="13" y="-1" width="6" height="19" fill="#8b5cf6" /></g>;
  if (id === 'power') return <PowerOrganizationSvg time={time} />;
  if (id === 'flag') return <g><path d="M-14-22v45" stroke="#cad7dc" strokeWidth="2" /><path d="M-12-21h30v16h-30z" fill="#f4c51c" /><path d="M-12-5h30v9h-30z" fill="#1e74bd" /><path d="M-12 4h30v10h-30z" fill="#d84141" /></g>;
  const bubbleText = text?.trim() || 'Idea clave';
  const bubbleLines = wrapText(bubbleText, 20).slice(0, 2);
  const firstLineY = bubbleLines.length === 1 ? 0 : -2.4;
  return <g aria-label={bubbleText}><path d="M-26-15h44q7 0 7 7v13q0 7-7 7H-5l-9 8 2-8h-14q-7 0-7-7v-13q0-7 7-7z" fill="#f8fafc" stroke="#9eb1b8" strokeWidth="1" /><text x="-4" y={firstLineY} textAnchor="middle" fill="#15222b" fontSize="2.65" fontFamily="DM Sans, sans-serif" fontWeight="700">{bubbleLines.map((line, index) => <tspan key={`${line}-${index}`} x="-4" dy={index === 0 ? 0 : 4.8}>{line}</tspan>)}</text></g>;
}

function PowerOrganizationSvg({ time }: { time: number }) {
  const pulse = 1 + Math.sin(time * 1.4) * .025;
  return <g transform="translate(35 -20)"><g transform={`scale(${pulse})`}>
    <text x="0" y="-24" textAnchor="middle" fill="#dbeafe" fontSize="3.1" fontFamily="DM Sans, sans-serif" fontWeight="700">ORGANIZACION DEL PODER</text>
    <circle cx="-12" cy="-6" r="15.5" fill="#102334" stroke="#c7d8df" strokeWidth=".8" />
    <path d="M-12-6L-12-21.5A15.5 15.5 0 0 1 1.42 1.75Z" fill="#10b981" stroke="#102334" strokeWidth=".55" />
    <path d="M-12-6L1.42 1.75A15.5 15.5 0 0 1-25.42 1.75Z" fill="#2563eb" stroke="#102334" strokeWidth=".55" />
    <path d="M-12-6L-25.42 1.75A15.5 15.5 0 0 1-12-21.5Z" fill="#eab308" stroke="#102334" strokeWidth=".55" />
    <circle cx="-12" cy="-6" r="3.2" fill="#f8fafc" opacity=".92" />
    <g fontFamily="DM Sans, sans-serif" fontSize="2.8" fontWeight="700">
      <rect x="7" y="-18" width="31" height="7" rx="2" fill="rgba(16,185,129,.88)" /><text x="22.5" y="-13.2" textAnchor="middle" fill="#06251f">EJECUTIVO</text>
      <rect x="7" y="-9" width="31" height="7" rx="2" fill="rgba(37,99,235,.88)" /><text x="22.5" y="-4.2" textAnchor="middle" fill="#eff6ff">JUDICIAL</text>
      <rect x="7" y="0" width="31" height="7" rx="2" fill="rgba(234,179,8,.92)" /><text x="22.5" y="4.8" textAnchor="middle" fill="#352500">LEGISLATIVO</text>
    </g>
    </g></g>;
}

function ConstitutionBook() {
  const firstSentence = `${article23.selectedFragments[0].text} ${article23.selectedFragments[1].text}`;
  const lines = wrapText(firstSentence, 27);
  return <g><path d="M-25-26h47v52h-47z" fill="#e5edf2" stroke="#8297a1" strokeWidth="1" /><path d="M-25-26l-5 3v50l5-3M22-26l5 3v50l-5-3" fill="#cddce1" stroke="#8297a1" strokeWidth="1" /><rect x="-20" y="-36" width="40" height="8" rx="2" fill="#2563eb" /><text x="0" y="-30.5" textAnchor="middle" fill="#e5f0ff" fontSize="3.5" fontFamily="DM Mono, monospace">FRAGMENTO LITERAL · ART. 23</text><text x="-19" y="-19" fill="#315363" fontSize="2.35" fontFamily="DM Sans, sans-serif" fontWeight="700">DERECHO DE PETICIÓN</text>{lines.map((line, index) => <text key={line} x="-19" y={-12 + index * 4.6} fill="#53717e" fontSize="2.4" fontFamily="DM Sans, sans-serif">{line}</text>)}<path d="M-19 16h35M-19 20h29" stroke="#93aab1" strokeWidth="1" /><circle cx="17" cy="19" r="2" fill="#eab308" /></g>;
}

function SettingBackdrop({ setting }: { setting: SceneSetting }) {
  const tone = sceneSettings.find((item) => item.id === setting)?.color ?? '#203642';
  if (setting === 'office') return <g><defs><linearGradient id="office-wall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#203943" /><stop offset="1" stopColor="#142a33" /></linearGradient><linearGradient id="office-floor" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#294750" /><stop offset="1" stopColor="#172e38" /></linearGradient></defs><rect width="100" height="178" fill="url(#office-wall)" /><rect y="103" width="100" height="75" fill="url(#office-floor)" /><path d="M0 103h100" stroke="#7ea5a2" strokeWidth="1.2" /><path d="M0 151h100M0 165h100M15 103l-6 75M39 103l-2 75M64 103l3 75M88 103l7 75" stroke="rgba(171,215,207,.18)" strokeWidth=".6" /><rect x="7" y="23" width="38" height="57" rx="2" fill="#9ed3d0" opacity=".16" stroke="#9bc3c4" /><path d="M11 28h30v47H11z" fill="#7cb4ba" opacity=".14" /><path d="M14 31h24M14 39h24M14 47h24M14 55h24M14 63h24" stroke="#c7e7df" strokeWidth="1" opacity=".48" /><path d="M27 24v55" stroke="#a5cbca" strokeWidth=".8" opacity=".55" /><rect x="67" y="22" width="26" height="65" rx="2" fill="#1a323b" stroke="#75979b" /><path d="M72 35h16M72 43h16M72 51h16M72 59h16M72 67h10" stroke="#91b5b2" strokeWidth="1.3" /><circle cx="84" cy="76" r="3" fill="#eab308" opacity=".7" /><path d="M52 12v17M48 12h8" stroke="#eab308" strokeWidth="1.2" opacity=".55" /><path d="M48 17h8" stroke="#f8fafc" strokeWidth=".7" opacity=".55" /><path d="M8 101h84" stroke="#0c1c23" strokeWidth="4" opacity=".6" /><path d="M0 0h100v15H0z" fill="#0d2028" opacity=".72" /><circle cx="50" cy="38" r="17" fill="#eab308" opacity=".07" /></g>;
  if (setting === 'tribunal') return <g><rect width="100" height="178" fill="#28293a" /><rect y="130" width="100" height="48" fill="#3e3a45" /><path d="M10 136V49M31 136V49M52 136V49M73 136V49M94 136V49" stroke="#d7c7a3" strokeWidth="6" opacity=".6" /><path d="M3 49h94M5 40h90" stroke="#e6d2a7" strokeWidth="3" opacity=".7" /><circle cx="50" cy="26" r="8" fill="#eab308" opacity=".75" /><path d="M50 17v18M42 26h16" stroke="#ffe47e" strokeWidth="2" opacity=".7" /></g>;
  if (setting === 'street') return <g><rect width="100" height="178" fill="#243b4c" /><rect y="94" width="100" height="84" fill="#27353d" /><path d="M0 138h100" stroke="#82939a" strokeWidth="1" /><path d="M7 143h18M42 143h18M77 143h18" stroke="#eab308" strokeWidth="2" /><rect x="7" y="29" width="14" height="65" fill="#1d5360" /><rect x="24" y="43" width="18" height="51" fill="#3f5263" /><rect x="68" y="37" width="23" height="57" fill="#374e60" /><path d="M12 40h5M12 48h5M29 54h7M29 63h7M74 48h10M74 56h10" stroke="#dce7e8" strokeWidth="2" opacity=".5" /><circle cx="15" cy="18" r="10" fill="#eab308" opacity=".5" /></g>;
  if (setting === 'park') return <g><rect width="100" height="178" fill="#244139" /><rect y="116" width="100" height="62" fill="#3d5e45" /><path d="M0 148q30-12 62 0t38 0v30H0z" fill="#b2a574" opacity=".42" /><circle cx="13" cy="53" r="20" fill="#2c6c50" /><circle cx="26" cy="43" r="18" fill="#3d8661" /><path d="M19 67v56" stroke="#5b4933" strokeWidth="5" /><circle cx="88" cy="57" r="21" fill="#2b7250" /><circle cx="74" cy="48" r="17" fill="#4c9565" /><path d="M81 67v55" stroke="#5b4933" strokeWidth="5" /><circle cx="60" cy="23" r="13" fill="#eab308" opacity=".65" /></g>;
  if (setting === 'home') return <g><rect width="100" height="178" fill="#4a3d35" /><rect y="113" width="100" height="65" fill="#6d5442" /><path d="M0 113h100" stroke="#af8666" strokeWidth="2" /><rect x="8" y="32" width="30" height="42" fill="#e7cc9b" opacity=".78" /><path d="M12 39h22M12 48h19M12 57h22" stroke="#826e54" strokeWidth="1.3" /><rect x="60" y="40" width="29" height="55" rx="2" fill="#342d2b" stroke="#bd8b56" /><path d="M66 48h17M66 56h17M66 64h17" stroke="#eab308" strokeWidth="1" opacity=".7" /></g>;
  if (setting === 'university') return <g><rect width="100" height="178" fill="#2e4b45" /><rect y="118" width="100" height="60" fill="#425f53" /><path d="M4 47h92" stroke="#b7c9bd" strokeWidth="3" /><path d="M13 48v70M31 48v70M50 48v70M69 48v70M87 48v70" stroke="#bccdbb" strokeWidth="4" /><path d="M10 39h80l-8-10H18z" fill="#d0d2b0" /><rect x="11" y="122" width="78" height="3" fill="#243d38" /></g>;
  if (setting === 'congress') return <g><rect width="100" height="178" fill={tone} /><rect y="124" width="100" height="54" fill="#544968" /><path d="M8 128h84M17 128V70M37 128V70M57 128V70M77 128V70" stroke="#cdbb95" strokeWidth="5" opacity=".7" /><path d="M8 70h84M13 60h74" stroke="#e1cda2" strokeWidth="3" opacity=".7" /><circle cx="50" cy="34" r="13" fill="#eab308" opacity=".66" /></g>;
  return <g><rect width="100" height="178" fill="#1b334c" /><rect y="121" width="100" height="57" fill="#273c51" /><rect x="8" y="25" width="84" height="54" fill="#102334" stroke="#7093a7" /><path d="M13 65h73" stroke="#56798d" strokeWidth="2" /><path d="M18 58h9v-16h9v10h9v-23h9v12h9v-7h9v24" fill="none" stroke="#10b981" strokeWidth="2" /><text x="12" y="35" fill="#eab308" fontSize="3.2" fontFamily="DM Mono, monospace">EN VIVO · DATOS Y CONTEXTO</text></g>;
}

function SubtitleBubble({ cue, config }: { cue: SubtitleCue; config: SubtitleConfig }) {
  const layout = fitSubtitleLayout(cue.text, config.fontSize, 84, Math.min(2, config.maxLines), 'DM Sans, sans-serif');
  const y = config.position === 'top' ? 23 + layout.height / 2 : config.position === 'center' ? 89 : 144;
  const fill = config.style === 'clean' ? 'rgba(0,0,0,.25)' : config.style === 'highlight' ? 'rgba(8, 38, 44, .88)' : 'rgba(0,0,0,.72)';
  return <g transform={`translate(50 ${y})`} data-subtitle-cue={cue.id} aria-label={`Subtítulo: ${cue.text}`}><rect x={-layout.width / 2} y={-layout.height / 2} width={layout.width} height={layout.height} rx="3" fill={fill} stroke="rgba(255,255,255,.18)" /><text textAnchor="middle" fill="#fff" fontSize={layout.fontSize} fontFamily="DM Sans, sans-serif" fontWeight="600">{layout.lines.map((line, index) => <tspan key={`${cue.id}-${index}`} x="0" y={-layout.height / 2 + 5 + index * layout.lineHeight}>{line}</tspan>)}</text>{config.style === 'highlight' && <rect x="-17" y={layout.height / 2 - 3} width="34" height="1.2" rx=".6" fill="#10b981" />}</g>;
}
