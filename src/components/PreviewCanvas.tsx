import { useEffect, useRef, useState } from 'react';
import type { MouseEvent as ReactMouseEvent } from 'react';
import { Captions, ChevronLeft, ChevronRight, Focus, Maximize2, Minimize2, Pause, Play, RotateCcw, ZoomIn, ZoomOut } from 'lucide-react';
import { useStudioStore } from '../store/useStudioStore';
import { mediaReference, resolveMediaSource } from '../lib/mediaStorage';
import { sceneTransitionFrame } from '../lib/sceneTransitions';
import { compositionAspectLabel, fitCompositionToViewport } from '../lib/compositionGeometry';
import type { AudioAsset, MediaAsset } from '../types/project';
import { SceneSvg } from './SceneSvg';

const formatTime = (seconds: number) => `${Math.floor(seconds / 60).toString().padStart(2, '0')}:${Math.floor(seconds % 60).toString().padStart(2, '0')}`;
const defaultSubtitleConfig = { showInPreview: true, burnIn: true, exportSidecar: true, maxLines: 2, fontSize: 3.8, position: 'bottom' as const, style: 'dark-box' as const };
const isFormTarget = (target: EventTarget | null) => target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement || target instanceof HTMLSelectElement || (target instanceof HTMLElement && target.isContentEditable);
const snapValue = (value: number, guides: number[]) => { const guide = guides.find((item) => Math.abs(value - item) < 1.2); return guide ?? value; };

export function PreviewCanvas() {
  const [grid, setGrid] = useState(false);
  const [subtitles, setSubtitles] = useState(true);
  const [expanded, setExpanded] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [editingTextId, setEditingTextId] = useState<string | null>(null);
  const [contextMenu, setContextMenu] = useState<{ id: string; x: number; y: number } | null>(null);
  const [precisionDebug, setPrecisionDebug] = useState(false);
  const [mediaSources, setMediaSources] = useState<Record<string, string>>({});
  const [libraryPreviewSource, setLibraryPreviewSource] = useState<string>();
  const [canvasViewport, setCanvasViewport] = useState({ width: 0, height: 0 });
  const canvasStageWrapRef = useRef<HTMLDivElement>(null);
  const { projects, currentProjectId, selectedSceneId, selectedElementId, selectedElementIds, selectedLibraryAssetKey, currentTime, isPlaying, setCurrentTime, togglePlayback, setSelectedElements, setSelectedScene, updateElement, updateProject, removeElement, duplicateElement, showNotice, beginHistoryAction, endHistoryAction, undo, redo } = useStudioStore();
  const project = projects.find((item) => item.id === currentProjectId);
  const selectedLibraryAsset = selectedLibraryAssetKey ? (() => {
    const [kind, id] = selectedLibraryAssetKey.split(':');
    return kind === 'media' ? project?.mediaAssets?.find((asset) => asset.id === id) : kind === 'audio' ? project?.audioAssets.find((asset) => asset.id === id) : undefined;
  })() : undefined;

  useEffect(() => {
    let cancelled = false;
    const releases: Array<() => void> = [];
    const resolve = async () => {
      const entries = await Promise.all((project?.mediaAssets ?? []).filter((asset) => asset.kind !== 'audio').flatMap((asset) => {
        const sources: Array<[string, string | undefined, string | undefined]> = [[asset.id, asset.dataUrl, asset.storageKey]];
        for (const quality of ['360p', '480p', '720p'] as const) {
          const key = asset.proxyKeys?.[quality];
          if (key) sources.push([`${asset.id}:${quality}`, mediaReference(key), key]);
        }
        return sources.map(async ([sourceKey, source, storageKey]) => {
          const resolved = await resolveMediaSource(source, storageKey);
          if (resolved) releases.push(resolved.revoke);
          return [sourceKey, resolved?.url] as const;
        });
      }));
      if (!cancelled) setMediaSources(Object.fromEntries(entries.filter((entry): entry is [string, string] => Boolean(entry[1]))));
    };
    void resolve();
    return () => { cancelled = true; releases.forEach((release) => release()); };
  }, [project?.id, project?.mediaAssets]);

  useEffect(() => {
    let cancelled = false;
    let release: (() => void) | undefined;
    setLibraryPreviewSource(undefined);
    if (!selectedLibraryAsset) return undefined;
    void resolveMediaSource(selectedLibraryAsset.dataUrl, selectedLibraryAsset.storageKey).then((resolved) => {
      if (!resolved) return;
      if (cancelled) resolved.revoke(); else { release = resolved.revoke; setLibraryPreviewSource(resolved.url); }
    });
    return () => { cancelled = true; release?.(); };
  }, [selectedLibraryAsset?.id, selectedLibraryAsset?.dataUrl, selectedLibraryAsset?.storageKey]);

  useEffect(() => {
    setSubtitles(project?.exportConfig.subtitleConfig?.showInPreview ?? true);
  }, [project?.exportConfig.subtitleConfig?.showInPreview]);

  useEffect(() => {
    if (!expanded) return undefined;
    document.body.classList.add('canvas-expanded-open');
    return () => document.body.classList.remove('canvas-expanded-open');
  }, [expanded]);

  useEffect(() => {
    const node = canvasStageWrapRef.current;
    if (!node || typeof ResizeObserver === 'undefined') return undefined;
    const measure = () => {
      const styles = getComputedStyle(node);
      const paddingX = Number.parseFloat(styles.paddingLeft) + Number.parseFloat(styles.paddingRight);
      const paddingY = Number.parseFloat(styles.paddingTop) + Number.parseFloat(styles.paddingBottom);
      setCanvasViewport({ width: Math.max(1, node.clientWidth - (Number.isFinite(paddingX) ? paddingX : 0)), height: Math.max(1, node.clientHeight - (Number.isFinite(paddingY) ? paddingY : 0)) });
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, [expanded]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (isFormTarget(event.target)) return;
      const modifier = event.ctrlKey || event.metaKey;
      if (modifier && event.key.toLowerCase() === 'z') {
        event.preventDefault();
        if (event.shiftKey) redo(); else undo();
        return;
      }
      if (modifier && event.key.toLowerCase() === 'y') {
        event.preventDefault();
        redo();
        return;
      }
      if (event.key === ' ') {
        event.preventDefault();
        togglePlayback();
        return;
      }
      if (event.key.toLowerCase() === 'f') {
        event.preventDefault();
        setZoom(1);
        return;
      }
      if (event.key === 'Escape') {
        if (editingTextId) setEditingTextId(null);
        else if (contextMenu) setContextMenu(null);
        else if (expanded) setExpanded(false);
        else setSelectedElements([]);
        return;
      }
      if ((event.key === 'Delete' || event.key === 'Backspace') && selectedElementIds.length) {
        event.preventDefault();
        const state = useStudioStore.getState();
        const liveProject = state.projects.find((item) => item.id === state.currentProjectId);
        const liveScene = liveProject?.scenes.find((scene) => scene.id === state.selectedSceneId);
        if (!liveScene) return;
        beginHistoryAction('Eliminar capas');
        selectedElementIds.filter((id) => liveScene.elements.some((element) => element.id === id)).forEach((id) => removeElement(liveScene.id, id));
        endHistoryAction();
        setSelectedElements([]);
        showNotice('Capa(s) eliminada(s).');
        return;
      }
      if ((event.key === 'ArrowLeft' || event.key === 'ArrowRight' || event.key === 'ArrowUp' || event.key === 'ArrowDown') && selectedElementIds.length) {
        event.preventDefault();
        const state = useStudioStore.getState();
        const liveProject = state.projects.find((item) => item.id === state.currentProjectId);
        const liveScene = liveProject?.scenes.find((scene) => scene.id === state.selectedSceneId);
        if (!liveScene) return;
        const step = event.shiftKey ? 5 : .5;
        const dx = event.key === 'ArrowLeft' ? -step : event.key === 'ArrowRight' ? step : 0;
        const dy = event.key === 'ArrowUp' ? -step : event.key === 'ArrowDown' ? step : 0;
        beginHistoryAction('Mover capas con teclado');
        selectedElementIds.forEach((id) => {
          const element = liveScene.elements.find((item) => item.id === id);
          if (element && !element.locked) updateElement(liveScene.id, id, { x: Math.max(0, Math.min(100, element.x + dx)), y: Math.max(0, Math.min(178, element.y + dy)) });
        });
        endHistoryAction();
        return;
      }
      if (modifier && event.key.toLowerCase() === 'd' && selectedElementIds.length) {
        event.preventDefault();
        const state = useStudioStore.getState();
        const liveProject = state.projects.find((item) => item.id === state.currentProjectId);
        const liveScene = liveProject?.scenes.find((scene) => scene.id === state.selectedSceneId);
        if (!liveScene) return;
        beginHistoryAction('Duplicar capas');
        const copies = selectedElementIds.map((id) => duplicateElement(liveScene.id, id)).filter((id): id is string => Boolean(id));
        endHistoryAction();
        setSelectedElements(copies);
        showNotice(`${copies.length} capa(s) duplicada(s).`);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [beginHistoryAction, contextMenu, editingTextId, endHistoryAction, expanded, redo, removeElement, selectedElementIds, setSelectedElements, showNotice, undo, duplicateElement, togglePlayback, updateElement]);

  if (!project) return null;
  const sceneStart = (sceneId: string) => project.scenes.slice(0, project.scenes.findIndex((scene) => scene.id === sceneId)).reduce((sum, scene) => sum + scene.duration, 0);
  const activeScene = project.scenes.find((scene) => currentTime >= sceneStart(scene.id) && currentTime < sceneStart(scene.id) + scene.duration) ?? project.scenes.find((scene) => scene.id === selectedSceneId) ?? project.scenes[0];
  const activeStart = activeScene ? sceneStart(activeScene.id) : 0;
  const localTime = Math.max(0, Math.min(activeScene?.duration ?? 1, currentTime - activeStart));
  const activeSceneIndex = activeScene ? project.scenes.findIndex((scene) => scene.id === activeScene.id) : 0;
  const previewTransition = activeScene ? sceneTransitionFrame(activeScene, localTime, activeSceneIndex === 0, activeSceneIndex === project.scenes.length - 1, project.fps) : { opacity: 1 };
  const mediaReplacesBackdrop = Boolean(activeScene?.elements.some((element) => element.kind === 'media' && (element.mediaRole === 'main' || element.mediaRole === 'background') && (element.width ?? 0) >= 90 && (element.height ?? 0) >= 150));
  const compositionAspect = project.resolution.width / Math.max(1, project.resolution.height);
  const fittedCanvas = canvasViewport.width && canvasViewport.height ? fitCompositionToViewport(canvasViewport.width, canvasViewport.height, compositionAspect) : undefined;

  const selectElement = (id: string | null, additive = false) => {
    if (!id) { setSelectedElements([]); return; }
    const next = additive ? (selectedElementIds.includes(id) ? selectedElementIds.filter((item) => item !== id) : [...selectedElementIds, id]) : [id];
    setSelectedElements(next);
  };

  const liveScene = () => {
    const state = useStudioStore.getState();
    const liveProject = state.projects.find((item) => item.id === state.currentProjectId);
    return liveProject?.scenes.find((scene) => scene.id === activeScene?.id) ?? liveProject?.scenes.find((scene) => scene.id === state.selectedSceneId);
  };
  const moveElement = (elementId: string, dx: number, dy: number) => {
    const scene = liveScene();
    if (!scene) return;
    const ids = selectedElementIds.includes(elementId) ? selectedElementIds : [elementId];
    ids.forEach((id) => {
      const element = scene.elements.find((item) => item.id === id);
      if (!element || element.locked) return;
      if (element.anchor?.enabled) updateElement(scene.id, id, { anchor: { ...element.anchor, offsetX: (element.anchor.offsetX ?? 0) + dx, offsetY: (element.anchor.offsetY ?? 0) + dy } });
      else updateElement(scene.id, id, { x: snapValue(Math.max(3, Math.min(97, element.x + dx)), [50, 25, 75]), y: snapValue(Math.max(10, Math.min(155, element.y + dy)), [32, 90, 130]) });
    });
  };
  const scaleElement = (elementId: string, scale: number) => { const scene = liveScene(); const element = scene?.elements.find((item) => item.id === elementId); if (scene && element && !element.locked) updateElement(scene.id, elementId, { scale }); };
  const rotateElement = (elementId: string, rotation: number) => { const scene = liveScene(); const element = scene?.elements.find((item) => item.id === elementId); if (scene && element && !element.locked) updateElement(scene.id, elementId, { rotation: Number(rotation.toFixed(1)) }); };
  const toggleSubtitles = () => { const next = !subtitles; setSubtitles(next); updateProject({ exportConfig: { ...project.exportConfig, subtitleConfig: { ...(project.exportConfig.subtitleConfig ?? defaultSubtitleConfig), showInPreview: next } } }); };
  const stepScene = (direction: -1 | 1) => { const index = project.scenes.findIndex((scene) => scene.id === activeScene?.id); const target = project.scenes[Math.max(0, Math.min(project.scenes.length - 1, index + direction))]; if (target) { setSelectedScene(target.id); setCurrentTime(sceneStart(target.id)); } };
  const resetPreview = () => { setCurrentTime(0); setSelectedScene(project.scenes[0]?.id ?? ''); setZoom(1); setExpanded(false); };
  const commitText = (id: string, text: string) => { if (activeScene) updateElement(activeScene.id, id, { text }); setEditingTextId(null); showNotice('Texto actualizado.'); };
  const editText = (id: string) => { const element = activeScene?.elements.find((item) => item.id === id); if (element?.kind === 'text' && !element.locked) { selectElement(id); setEditingTextId(id); } };
  const openContextMenu = (id: string, event: ReactMouseEvent<SVGElement>) => { event.preventDefault(); selectElement(id); setContextMenu({ id, x: event.clientX, y: event.clientY }); };
  const contextElement = activeScene?.elements.find((element) => element.id === contextMenu?.id);
  const duplicateContextElement = () => { if (!activeScene || !contextElement) return; const copyId = duplicateElement(activeScene.id, contextElement.id); if (copyId) selectElement(copyId); setContextMenu(null); showNotice('Capa duplicada.'); };
  const toggleContextVisibility = () => { if (!activeScene || !contextElement) return; updateElement(activeScene.id, contextElement.id, { visible: contextElement.visible === false }); setContextMenu(null); showNotice(contextElement.visible === false ? 'Capa mostrada.' : 'Capa oculta.'); };
  const deleteContextElement = () => { if (!activeScene || !contextElement) return; removeElement(activeScene.id, contextElement.id); selectElement(null); setContextMenu(null); showNotice('Capa eliminada.'); };
  const selectBox = (ids: string[], additive = false) => {
    setSelectedElements(additive ? Array.from(new Set([...selectedElementIds, ...ids])) : ids);
  };
  const alignSelection = (mode: 'left' | 'center-x' | 'right' | 'top' | 'center-y' | 'bottom' | 'distribute-x' | 'distribute-y' | 'snap') => {
    const scene = liveScene();
    if (!scene || selectedElementIds.length < 2) { showNotice('Selecciona al menos dos capas para alinear.'); return; }
    const elements = selectedElementIds.map((id) => scene.elements.find((element) => element.id === id)).filter((element): element is NonNullable<typeof element> => Boolean(element && !element.locked));
    if (elements.length < 2) return;
    const xs = elements.map((element) => element.x);
    const ys = elements.map((element) => element.y);
    const minX = Math.min(...xs);
    const maxX = Math.max(...xs);
    const minY = Math.min(...ys);
    const maxY = Math.max(...ys);
    const sortedX = elements.slice().sort((a, b) => a.x - b.x);
    const sortedY = elements.slice().sort((a, b) => a.y - b.y);
    beginHistoryAction('Alinear capas');
    elements.forEach((element) => {
      const xRank = sortedX.findIndex((item) => item.id === element.id);
      const yRank = sortedY.findIndex((item) => item.id === element.id);
      const x = mode === 'left' ? minX : mode === 'right' ? maxX : mode === 'center-x' ? (minX + maxX) / 2 : mode === 'distribute-x' && xRank > 0 && xRank < sortedX.length - 1 ? minX + ((maxX - minX) * xRank) / (sortedX.length - 1) : mode === 'snap' ? snapValue(element.x, [25, 50, 75]) : element.x;
      const y = mode === 'top' ? minY : mode === 'bottom' ? maxY : mode === 'center-y' ? (minY + maxY) / 2 : mode === 'distribute-y' && yRank > 0 && yRank < sortedY.length - 1 ? minY + ((maxY - minY) * yRank) / (sortedY.length - 1) : mode === 'snap' ? snapValue(element.y, [32, 90, 130]) : element.y;
      updateElement(scene.id, element.id, { x: Number(x.toFixed(2)), y: Number(y.toFixed(2)) });
    });
    endHistoryAction();
    showNotice(`Capas ${mode === 'snap' ? 'ajustadas a guías' : 'alineadas'}.`);
  };
  const resetTransforms = () => {
    const scene = liveScene();
    if (!scene || !selectedElementIds.length) return;
    beginHistoryAction('Restablecer transformaciones');
    selectedElementIds.forEach((id) => {
      const element = scene.elements.find((item) => item.id === id);
      if (element && !element.locked) updateElement(scene.id, id, { scale: 1, rotation: 0, opacity: 1, pivot: undefined });
    });
    endHistoryAction();
    showNotice('Transformaciones restablecidas.');
  };

  return <div className={`editor-panel canvas-panel ${expanded ? 'expanded' : ''}`} onPointerDown={(event) => { if (!(event.target instanceof Element) || !event.target.closest('.canvas-context-menu')) setContextMenu(null); }}>
    <div className="canvas-topbar"><div className="canvas-topbar-left"><span className="canvas-mode"><span className="status-dot" /> Previsualización</span><span className="muted" style={{ fontSize: 9 }}>{activeScene?.number ?? 1} / {project.scenes.length} · {activeScene?.title}</span></div><div className="canvas-topbar-right"><button className={`small-icon-btn ${grid ? 'active-tool' : ''}`} title="Guías" aria-label="Guías" onClick={() => setGrid((value) => !value)}><Focus size={14} /></button><button className={`small-icon-btn ${subtitles ? 'active-tool' : ''}`} title="Subtítulos" aria-label="Subtítulos" onClick={toggleSubtitles}><Captions size={14} /></button><button className="small-icon-btn" title="Alejar" aria-label="Alejar visor" onClick={() => setZoom((value) => Math.max(.5, Number((value - .1).toFixed(2))))}><ZoomOut size={14} /></button><span className="canvas-zoom-label">{Math.round(zoom * 100)}%</span><button className="small-icon-btn" title="Acercar" aria-label="Acercar visor" onClick={() => setZoom((value) => Math.min(2, Number((value + .1).toFixed(2))))}><ZoomIn size={14} /></button><button className="small-icon-btn" title="Centrar y ajustar" aria-label="Centrar visor" onClick={() => setZoom(1)}><Focus size={14} /></button><button className="small-icon-btn" title={expanded ? 'Salir de pantalla completa' : 'Expandir visor'} aria-label={expanded ? 'Salir de pantalla completa' : 'Expandir visor'} onClick={() => setExpanded((value) => !value)}>{expanded ? <Minimize2 size={14} /> : <Maximize2 size={14} />}</button></div></div>
    <div className="canvas-precision-toolbar" aria-label="Herramientas de precisión"><span>PRECISIÓN</span><button className={precisionDebug ? 'active-tool' : ''} title="Mostrar cajas, pivotes y coordenadas" onClick={() => setPrecisionDebug((value) => !value)}>DBG</button><button title="Alinear izquierda" disabled={selectedElementIds.length < 2} onClick={() => alignSelection('left')}>←</button><button title="Centrar horizontal" disabled={selectedElementIds.length < 2} onClick={() => alignSelection('center-x')}>↔</button><button title="Alinear derecha" disabled={selectedElementIds.length < 2} onClick={() => alignSelection('right')}>→</button><button title="Alinear arriba" disabled={selectedElementIds.length < 2} onClick={() => alignSelection('top')}>↑</button><button title="Centrar vertical" disabled={selectedElementIds.length < 2} onClick={() => alignSelection('center-y')}>↕</button><button title="Alinear abajo" disabled={selectedElementIds.length < 2} onClick={() => alignSelection('bottom')}>↓</button><button title="Distribuir horizontalmente" disabled={selectedElementIds.length < 3} onClick={() => alignSelection('distribute-x')}>H</button><button title="Distribuir verticalmente" disabled={selectedElementIds.length < 3} onClick={() => alignSelection('distribute-y')}>V</button><button title="Ajustar a guías" disabled={!selectedElementIds.length} onClick={() => alignSelection('snap')}>SNAP</button><button title="Restablecer transformaciones" disabled={!selectedElementIds.length} onClick={resetTransforms}>RESET</button></div>
    <div className="canvas-stage-wrap" ref={canvasStageWrapRef}><div className={`canvas-stage ${grid ? 'grid-on' : ''}`} data-canvas-resolution={`${project.resolution.width}x${project.resolution.height}`} style={{ transform: `scale(${zoom})`, aspectRatio: `${project.resolution.width} / ${project.resolution.height}`, ...(fittedCanvas ? { width: `${fittedCanvas.width}px`, height: `${fittedCanvas.height}px` } : {}) }}><span className="canvas-overlay-label">{project.resolution.width} × {project.resolution.height} · {compositionAspectLabel(project.resolution)}</span>{selectedLibraryAsset ? <LibraryMediaPreview asset={selectedLibraryAsset} source={libraryPreviewSource} /> : activeScene && <SceneSvg scene={activeScene} compositionResolution={project.resolution} characters={project.characters} objects={project.objects} assets={project.assets} mediaAssets={project.mediaAssets} mediaSources={mediaSources} audioAssets={project.audioAssets} audioTracks={project.audioTracks} globalTime={currentTime} time={localTime} playing={isPlaying} fps={project.fps} selectedElementId={selectedElementId} selectedElementIds={selectedElementIds} editingTextId={editingTextId} onSelectElement={selectElement} onBoxSelect={selectBox} onEditText={editText} onContextMenuElement={openContextMenu} onCommitText={commitText} onCancelText={() => setEditingTextId(null)} onMoveElement={moveElement} onScaleElement={scaleElement} onRotateElement={rotateElement} onTransformStart={() => beginHistoryAction('Transformar capa')} onTransformEnd={endHistoryAction} showSubtitles={subtitles} subtitleConfig={project.exportConfig.subtitleConfig} editorMode showPrecisionDebug={precisionDebug} transparentBackdrop={mediaReplacesBackdrop} contentTransform={previewTransition.transform} contentClipPath={previewTransition.clipPath} contentOpacity={previewTransition.opacity} />}</div></div>
    {contextMenu && contextElement && <div className="canvas-context-menu" role="menu" style={{ left: contextMenu.x, top: contextMenu.y }} onPointerDown={(event) => event.stopPropagation()}><span className="context-menu-title">{contextElement.name}</span>{contextElement.kind === 'text' && <button role="menuitem" onClick={() => { editText(contextElement.id); setContextMenu(null); }}>Editar texto</button>}<button role="menuitem" onClick={duplicateContextElement}>Duplicar capa</button><button role="menuitem" onClick={toggleContextVisibility}>{contextElement.visible === false ? 'Mostrar capa' : 'Ocultar capa'}</button><button role="menuitem" onClick={() => { updateElement(activeScene.id, contextElement.id, { locked: !contextElement.locked }); setContextMenu(null); showNotice(contextElement.locked ? 'Capa desbloqueada.' : 'Capa bloqueada.'); }}>{contextElement.locked ? 'Desbloquear capa' : 'Bloquear capa'}</button><button className="context-danger" role="menuitem" onClick={deleteContextElement}>Eliminar capa</button></div>}
    <div className="canvas-interaction-hint">Doble clic en texto · Arrastra para mover · Shift selecciona · Ctrl/⌘ + D duplica · Ctrl/⌘ + Z deshace</div>
    <div className="canvas-bottom"><button className="canvas-control" aria-label="Escena anterior" title="Escena anterior" onClick={() => stepScene(-1)}><ChevronLeft size={17} /></button><button className="canvas-control" aria-label="Reiniciar" title="Reiniciar previsualización" onClick={resetPreview}><RotateCcw size={14} /></button><button className="canvas-control" aria-label="Retroceder" title="Retroceder medio segundo" onClick={() => setCurrentTime(Math.max(0, currentTime - .5))}><RotateCcw size={14} /></button><button className="canvas-control play" aria-label={isPlaying ? 'Pausar' : 'Reproducir'} onClick={togglePlayback}>{isPlaying ? <Pause size={15} /> : <Play size={15} fill="currentColor" />}</button><button className="canvas-control" aria-label="Avanzar" title="Avanzar medio segundo" onClick={() => setCurrentTime(Math.min(project.duration, currentTime + .5))}><RotateCcw size={14} style={{ transform: 'scaleX(-1)' }} /></button><button className="canvas-control" aria-label="Escena siguiente" title="Escena siguiente" onClick={() => stepScene(1)}><ChevronRight size={17} /></button><span className="canvas-time">{formatTime(currentTime)} / {formatTime(project.duration)}</span></div>
  </div>;
}

function LibraryMediaPreview({ asset, source }: { asset: MediaAsset | AudioAsset; source?: string }) {
  return <div className="library-media-preview" data-testid="library-media-preview">
    <div className="library-media-preview-surface">
      {source && asset.kind === 'video' && <video src={source} controls playsInline preload="metadata" aria-label={`Previsualización de ${asset.name}`} />}
      {source && asset.kind === 'audio' && <div className="library-audio-preview"><AudioPreviewIcon /><audio src={source} controls preload="metadata" aria-label={`Preescucha de ${asset.name}`} /></div>}
      {source && asset.kind === 'image' && <img src={source} alt={asset.name} />}
      {!source && <span className="library-media-loading">Cargando medio desde IndexedDB…</span>}
    </div>
    <div className="library-media-preview-meta"><strong>{asset.name}</strong><span>{asset.kind} · {asset.mimeType}{asset.sizeBytes ? ` · ${Math.round(asset.sizeBytes / 1024)} KB` : ''}{asset.duration ? ` · ${asset.duration.toFixed(2)} s` : ''}</span><small>Previsualización de biblioteca · el original permanece sin modificar</small></div>
  </div>;
}

function AudioPreviewIcon() { return <span className="library-audio-preview-icon" aria-hidden="true">♫</span>; }
