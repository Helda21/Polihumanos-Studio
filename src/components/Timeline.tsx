import { useEffect, useRef, useState } from 'react';
import type { DragEvent as ReactDragEvent, MouseEvent, PointerEvent as ReactPointerEvent, ReactNode } from 'react';
import { ArrowDown, ArrowUp, AudioLines, Camera, Captions, ChevronDown, ChevronRight, Copy, Eye, EyeOff, Film, Layers3, LockKeyhole, Magnet, Minus, Plus, Scissors, Trash2, Type, Unlock, Users, Volume2, VolumeX } from 'lucide-react';
import { snapTimelineTime, timelineFrameDuration } from '../lib/mediaTimeline';
import { planTimelineGroupMove, snapTimelineToGuide } from '../lib/timelineSnapping';
import { makeId } from '../lib/id';
import { useStudioStore } from '../store/useStudioStore';
import type { AudioAsset, ElementKind, MediaAsset, Project, SubtitleCue, TimelineElement } from '../types/project';

const format = (seconds: number) => `${Math.floor(seconds / 60).toString().padStart(2, '0')}:${Math.floor(seconds % 60).toString().padStart(2, '0')}`;

const splitSelectedClip = () => {
  const state = useStudioStore.getState();
  const project = state.projects.find((item) => item.id === state.currentProjectId);
  const scene = project?.scenes.find((item) => item.id === state.selectedSceneId);
  const element = scene?.elements.find((item) => item.id === state.selectedElementId);
  if (!project || !scene || !element) {
    state.showNotice('Selecciona un clip para dividirlo.');
    return;
  }
  const sceneStart = project.scenes.slice(0, project.scenes.findIndex((item) => item.id === scene.id)).reduce((sum, item) => sum + item.duration, 0);
  const secondId = state.splitElement(scene.id, element.id, state.currentTime - sceneStart, project.fps);
  if (!secondId) {
    state.showNotice('El cabezal debe estar dentro del clip, dejando al menos un fotograma a cada lado.');
    return;
  }
  state.setSelectedElements([secondId]);
  state.showNotice('Clip dividido en el cabezal.');
};

export function Timeline() {
  const [trackZoom, setTrackZoom] = useState(1);
  const [snapEnabled, setSnapEnabled] = useState(true);
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});
  const [selectedAudioTrackId, setSelectedAudioTrackId] = useState<string | null>(null);
  const [selectedSubtitleId, setSelectedSubtitleId] = useState<string | null>(null);
  const [gestureReadout, setGestureReadout] = useState<string | null>(null);
  const {
    projects, currentProjectId, selectedSceneId, selectedElementId, selectedElementIds,
    setSelectedScene, setSelectedElements, setSelectedLibraryAsset,
    setCurrentTime, currentTime, updateElement, addMediaLayer, addAudioTrack, updateAudioTrack,
    duplicateAudioTrack, removeAudioTrack, splitAudioTrack, reorderAudioTrack, beginHistoryAction, endHistoryAction,
    moveTimelineElement, trimTimelineElement, reorderScene, addSubtitle, updateSubtitle,
    removeSubtitle, setMediaTransition, showNotice,
  } = useStudioStore();

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target;
      if (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement || target instanceof HTMLSelectElement || (target instanceof HTMLElement && target.isContentEditable)) return;
      if (!event.ctrlKey && !event.metaKey && !event.altKey && event.key.toLowerCase() === 's') {
        event.preventDefault();
        splitSelectedClip();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const project = projects.find((item) => item.id === currentProjectId);
  if (!project) return null;
  const total = Math.max(1, project.duration);
  const sceneStart = (sceneId: string) => project.scenes.slice(0, project.scenes.findIndex((scene) => scene.id === sceneId)).reduce((sum, scene) => sum + scene.duration, 0);
  const frameStep = timelineFrameDuration(project.fps);
  const timelineSubtitles: SubtitleCue[] = project.scenes.flatMap((scene) => {
    const offset = sceneStart(scene.id);
    return scene.subtitles.map((cue) => ({ ...cue, start: offset + cue.start, end: offset + cue.end }));
  });
  const selectedSubtitle = timelineSubtitles.find((cue) => cue.id === selectedSubtitleId);
  const selectedAudioTrack = project.audioTracks.find((track) => track.id === selectedAudioTrackId);
  const selectedScene = project.scenes.find((scene) => scene.id === selectedSceneId);
  const selectedMediaElement = selectedScene?.elements.find((element) => element.id === selectedElementId && element.kind === 'media');
  const toggleMediaDissolve = () => {
    if (!selectedScene || !selectedMediaElement) {
      showNotice('Selecciona el clip entrante para aplicar una disolución.');
      return;
    }
    setMediaTransition(selectedScene.id, selectedMediaElement.id, selectedMediaElement.transitionIn?.type === 'dissolve' ? undefined : { type: 'dissolve', duration: .35 });
  };

  const createSubtitle = () => {
    const maxStart = Math.max(0, total - frameStep);
    const start = Math.min(maxStart, snapTimelineTime(currentTime, project.fps));
    const cue: SubtitleCue = { id: makeId('subtitle'), start, end: Math.min(total, start + Math.max(frameStep, 1.5)), text: 'Nuevo subtítulo' };
    addSubtitle(cue);
    setSelectedSubtitleId(cue.id);
    showNotice('Subtítulo creado.');
  };
  const seekAtClientX = (clientX: number, target: HTMLElement) => {
    const rect = target.getBoundingClientRect();
    const ratio = (clientX - rect.left) / Math.max(1, rect.width);
    setCurrentTime(snapTimelineTime(Math.max(0, Math.min(total, ratio * total)), project.fps));
  };
  const seek = (event: MouseEvent<HTMLDivElement>) => seekAtClientX(event.clientX, event.currentTarget);
  const startRulerDrag = (event: ReactPointerEvent<HTMLDivElement>) => {
    event.preventDefault();
    const ruler = event.currentTarget;
    seekAtClientX(event.clientX, ruler);
    const onMove = (moveEvent: PointerEvent) => seekAtClientX(moveEvent.clientX, ruler);
    const onUp = () => { window.removeEventListener('pointermove', onMove); window.removeEventListener('pointerup', onUp); };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp, { once: true });
  };
  const ticks = Array.from({ length: Math.ceil(total / 5) + 1 }, (_, index) => index * 5).filter((value) => value <= total);
  const elementRows: Array<{ label: string; icon: ReactNode; kind: ElementKind }> = [
    { label: 'Media · vídeo / imagen', icon: <Film size={12} />, kind: 'media' },
    { label: 'Personajes', icon: <Users size={12} />, kind: 'character' },
    { label: 'Objetos / assets', icon: <span className="track-color track-blue" />, kind: 'object' },
    { label: 'Textos editoriales', icon: <Type size={12} />, kind: 'text' },
  ];
  const toggleTrack = (kind: ElementKind, field: 'visible' | 'locked') => {
    const elements = project.scenes.flatMap((scene) => scene.elements.filter((element) => element.kind === kind));
    if (!elements.length) return;
    const next = field === 'visible' ? !elements.some((element) => element.visible !== false) : !elements.some((element) => !element.locked);
    beginHistoryAction(`${field === 'visible' ? 'Cambiar visibilidad' : 'Bloquear'} ${kind}`);
    project.scenes.forEach((scene) => scene.elements.filter((element) => element.kind === kind).forEach((element) => updateElement(scene.id, element.id, { [field]: next })));
    endHistoryAction();
  };
  const dropAsset = (event: ReactDragEvent<HTMLDivElement>, targetTrack: 'media' | 'audio') => {
    const raw = event.dataTransfer.getData('application/x-polihumanos-media');
    if (!raw) return;
    event.preventDefault();
    try {
      const payload = JSON.parse(raw) as { kind?: string; assetId?: string };
      if (!payload.assetId || payload.kind !== targetTrack) return;
      const track = (event.target as Element).closest('.timeline-track') as HTMLElement | null;
      const rect = (track ?? event.currentTarget).getBoundingClientRect();
      const globalTime = Math.max(0, Math.min(total, ((event.clientX - rect.left) / Math.max(1, rect.width)) * total));
      const targetScene = project.scenes.find((item) => globalTime < sceneStart(item.id) + item.duration) ?? project.scenes.at(-1);
      if (!targetScene) return;
      if (targetTrack === 'media') {
        const elementId = addMediaLayer(targetScene.id, payload.assetId, 'overlay', Math.max(0, globalTime - sceneStart(targetScene.id)));
        if (elementId) { setSelectedElements([elementId]); setCurrentTime(globalTime); showNotice('Medio colocado en la pista de video.'); }
        return;
      }
      const asset = project.audioAssets.find((item) => item.id === payload.assetId);
      if (!asset) return;
      const id = makeId('audio-track');
      addAudioTrack({ id, name: asset.name, type: 'voice', assetId: asset.id, volume: 1, start: globalTime, end: Math.min(total, globalTime + Math.max(frameStep, asset.duration ?? 5)), speed: 1, fadeIn: .15, fadeOut: .25, sourceKind: asset.source });
      setSelectedAudioTrackId(id);
      setSelectedLibraryAsset(null);
      setCurrentTime(globalTime);
      showNotice('Audio colocado en la pista de audio.');
    } catch {
      showNotice('No se pudo colocar el medio en la línea de tiempo.');
    }
  };
  const toggleRow = (kind: string) => setCollapsed((state) => ({ ...state, [kind]: !state[kind] }));
  const trackStyle = { minWidth: `${780 * trackZoom}px` };

  return <div className="editor-panel timeline-panel">
    {selectedMediaElement && <div className="timeline-transition-bar"><span>Clip entrante · {selectedMediaElement.name}</span><button className="timeline-split-btn timeline-dissolve-btn" aria-label={selectedMediaElement.transitionIn?.type === 'dissolve' ? 'Quitar disolución del clip' : 'Aplicar disolución al clip'} title="Disolución entre este clip y el anterior" onClick={toggleMediaDissolve}>{selectedMediaElement.transitionIn?.type === 'dissolve' ? 'Quitar disolución' : 'Disolver entrada'}</button></div>}
    <div className="timeline-toolbar"><div className="timeline-title"><Layers3 size={14} /> Línea de tiempo <span className="muted">· {format(total)} · {project.fps} fps</span></div><div className="timeline-tools"><button className="timeline-split-btn" aria-label="Dividir clip en el cabezal" title="Dividir clip en el cabezal (S)" onClick={splitSelectedClip}><Scissors size={13} /> Dividir</button><button className="small-icon-btn" aria-label="Fotograma anterior" title="Fotograma anterior" onClick={() => setCurrentTime(Math.max(0, currentTime - frameStep))}>‹</button><button className="small-icon-btn" aria-label="Fotograma siguiente" title="Fotograma siguiente" onClick={() => setCurrentTime(Math.min(total, currentTime + frameStep))}>›</button><button className="small-icon-btn" aria-label="Más zoom temporal" title="Más zoom temporal" onClick={() => setTrackZoom((value) => Math.min(3, Number((value + .25).toFixed(2))))}><Plus size={13} /></button><button className="small-icon-btn" aria-label="Menos zoom temporal" title="Menos zoom temporal" onClick={() => setTrackZoom((value) => Math.max(.75, Number((value - .25).toFixed(2))))}><Minus size={13} /></button></div><button className={"timeline-snap-toggle " + (snapEnabled ? "active" : "")} aria-label={snapEnabled ? "Desactivar ajuste magnético" : "Activar ajuste magnético"} title="Ajustar clips a bordes, cabezal y límites de escena" onClick={() => setSnapEnabled((value) => !value)}><Magnet size={12} /> {snapEnabled ? "Imán" : "Imán off"}</button><span className="timeline-gesture-readout">{gestureReadout ?? 'S divide en el cabezal'}</span><div className="timeline-zoom"><span className="muted" style={{ fontSize: 9 }}>{Math.round(trackZoom * 100)}%</span><span className="muted">·</span><span className="timeline-snap">SNAP {frameStep.toFixed(3)}s</span></div></div>
    {selectedAudioTrack && <AudioTrackControls track={selectedAudioTrack} onUpdate={(patch) => updateAudioTrack(selectedAudioTrack.id, patch)} />}
    {selectedSubtitle && <SubtitleEditor cue={selectedSubtitle} onUpdate={(patch) => updateSubtitle(selectedSubtitle.id, patch)} onRemove={() => { removeSubtitle(selectedSubtitle.id); setSelectedSubtitleId(null); }} />}
    <div className="timeline-scroll" onDragOver={(event) => { if (event.dataTransfer.types.includes('application/x-polihumanos-media')) event.preventDefault(); }} onDrop={(event) => { const target = (event.target as Element).closest('.timeline-track'); const label = target?.closest('.timeline-row')?.querySelector('.timeline-label')?.textContent ?? ''; const track = label.includes('Audio') ? 'audio' : label.includes('Media') ? 'media' : null; if (track) dropAsset(event, track); }}>
      <div className="timeline-ruler" style={trackStyle} role="slider" tabIndex={0} aria-label="Cabezal de reproducción" aria-valuemin={0} aria-valuemax={total} aria-valuenow={currentTime} onPointerDown={startRulerDrag}><span className="ruler-playhead" style={{ left: `${(currentTime / total) * 100}%` }} />{ticks.map((tick) => <span className="ruler-tick" key={tick} style={{ left: `${(tick / total) * 100}%` }}><span>{format(tick)}</span></span>)}</div>
      <div className="timeline-row"><div className="timeline-label"><Layers3 size={12} /> <span className="timeline-label-copy">Escenas</span></div><div className="timeline-track" style={trackStyle} onClick={seek}>{project.scenes.map((scene, index) => <button key={scene.id} draggable className={`scene-block ${scene.id === selectedSceneId ? 'active' : ''}`} style={{ left: `${(sceneStart(scene.id) / total) * 100}%`, width: `${(scene.duration / total) * 100}%` }} onDragStart={(event) => event.dataTransfer.setData('text/scene-index', String(index))} onDragOver={(event) => event.preventDefault()} onDrop={(event) => { const sourceIndex = Number(event.dataTransfer.getData('text/scene-index')); if (Number.isFinite(sourceIndex) && sourceIndex !== index) reorderScene(project.scenes[sourceIndex].id, index); }} onClick={(event) => { event.stopPropagation(); setSelectedScene(scene.id); setCurrentTime(sceneStart(scene.id)); }}>{scene.number}. {scene.title}</button>)}<span className="playhead" style={{ left: `${(currentTime / total) * 100}%` }} /></div></div>
      <div className="timeline-row"><div className="timeline-label"><Camera size={12} /> <span className="timeline-label-copy">Cámara</span></div><div className="timeline-track" style={trackStyle} onClick={seek}>{project.scenes.map((scene) => <button key={scene.id} className="camera-block" style={{ left: `${(sceneStart(scene.id) / total) * 100}%`, width: `${(scene.duration / total) * 100}%` }} onClick={(event) => { event.stopPropagation(); setSelectedScene(scene.id); setCurrentTime(sceneStart(scene.id)); }}>{scene.camera}</button>)}<span className="playhead" style={{ left: `${(currentTime / total) * 100}%` }} /></div></div>
      {elementRows.map((row) => <ElementTrack key={row.label} label={row.label} icon={row.icon} kind={row.kind} project={project} total={total} currentTime={currentTime} sceneStart={sceneStart} selectedElementId={selectedElementId} selectedElementIds={selectedElementIds} setSelectedScene={setSelectedScene} setSelectedElements={setSelectedElements} setCurrentTime={setCurrentTime} seek={seek} moveTimelineElement={moveTimelineElement} trimTimelineElement={trimTimelineElement} beginHistoryAction={beginHistoryAction} endHistoryAction={endHistoryAction} onGestureReadout={setGestureReadout} onToggleVisibility={() => toggleTrack(row.kind, 'visible')} onToggleLocked={() => toggleTrack(row.kind, 'locked')} collapsed={Boolean(collapsed[row.kind])} onToggleCollapsed={() => toggleRow(row.kind)} trackStyle={trackStyle} snapEnabled={snapEnabled} />)}
      <SubtitleTrack cues={timelineSubtitles} total={total} fps={project.fps} currentTime={currentTime} selectedId={selectedSubtitleId} trackStyle={trackStyle} onSeek={seek} onCreate={createSubtitle} onSelect={(cue) => { setSelectedSubtitleId(cue.id); setCurrentTime(cue.start); }} onUpdate={(id, patch) => updateSubtitle(id, patch)} onRemove={(id) => { removeSubtitle(id); if (selectedSubtitleId === id) setSelectedSubtitleId(null); }} />
      {project.audioTracks.map((track, index) => <div className="timeline-row audio-lane-row" data-audio-track-id={track.id} key={track.id}><div className="timeline-label"><AudioLines size={12} /><span className="timeline-label-copy">{track.name}</span><span className="track-controls"><button title="Subir pista de audio" aria-label={'Subir pista de audio ' + track.name} disabled={index === 0} onClick={() => reorderAudioTrack(track.id, index - 1)}><ArrowUp size={11} /></button><button title="Bajar pista de audio" aria-label={'Bajar pista de audio ' + track.name} disabled={index === project.audioTracks.length - 1} onClick={() => reorderAudioTrack(track.id, index + 1)}><ArrowDown size={11} /></button><button title={track.muted ? 'Activar pista' : 'Silenciar pista'} aria-label={track.muted ? 'Activar pista ' + track.name : 'Silenciar pista ' + track.name} onClick={() => updateAudioTrack(track.id, { muted: !track.muted })}>{track.muted ? <VolumeX size={11} /> : <Volume2 size={11} />}</button></span></div><div className="timeline-track" style={trackStyle} onClick={seek}><AudioClipBlock track={track} asset={project.audioAssets.find((item) => item.id === track.assetId)} total={total} selected={selectedAudioTrackId === track.id} onSelect={() => { setSelectedAudioTrackId(track.id); setCurrentTime(track.start); }} onUpdate={(patch) => updateAudioTrack(track.id, patch)} fps={project.fps} onGestureReadout={setGestureReadout} onDuplicate={() => duplicateAudioTrack(track.id)} onSplit={() => splitAudioTrack(track.id, currentTime)} onRemove={() => { removeAudioTrack(track.id); if (selectedAudioTrackId === track.id) setSelectedAudioTrackId(null); }} beginHistoryAction={beginHistoryAction} endHistoryAction={endHistoryAction} /><span className="playhead" style={{ left: ((currentTime / total) * 100) + '%' }} /></div></div>)}
      {!project.audioTracks.length && <div className="timeline-row"><div className="timeline-label"><AudioLines size={12} /> Audio</div><div className="timeline-track" style={trackStyle}><span className="track-empty">Sin pistas de audio · importa una voz WAV/MP3 desde Voice Studio</span></div></div>}
    </div>
  </div>;
}

function AudioTrackControls({ track, onUpdate }: { track: Project['audioTracks'][number]; onUpdate: (patch: Partial<Project['audioTracks'][number]>) => void }) {
  const duration = Math.max(.01, track.end - track.start);
  const number = (value: string, fallback: number) => Number.isFinite(Number(value)) ? Number(value) : fallback;
  return <div className="timeline-audio-editor" aria-label={`Controles de audio para ${track.name}`}><strong><AudioLines size={12} /> {track.name}</strong><label>Volumen <input type="range" min="0" max="1" step=".01" value={track.volume} onChange={(event) => onUpdate({ volume: Number(event.target.value) })} /></label><label>Entrada <input type="number" min="0" max={duration} step=".05" value={track.fadeIn ?? 0} onChange={(event) => onUpdate({ fadeIn: Math.max(0, Math.min(duration, number(event.target.value, 0))) })} /> s</label><label>Salida <input type="number" min="0" max={duration} step=".05" value={track.fadeOut ?? 0} onChange={(event) => onUpdate({ fadeOut: Math.max(0, Math.min(duration, number(event.target.value, 0))) })} /> s</label><button className="small-icon-btn" title={track.muted ? 'Activar pista' : 'Silenciar pista'} onClick={() => onUpdate({ muted: !track.muted })}>{track.muted ? <VolumeX size={12} /> : <Volume2 size={12} />}</button></div>;
}

function SubtitleEditor({ cue, onUpdate, onRemove }: { cue: SubtitleCue; onUpdate: (patch: Partial<SubtitleCue>) => void; onRemove: () => void }) {
  return <div className="timeline-subtitle-editor" aria-label="Inspector rápido de subtítulo"><strong><Captions size={12} /> Subtítulo</strong><textarea aria-label="Texto del subtítulo" value={cue.text} onChange={(event) => onUpdate({ text: event.target.value })} rows={2} /><label>Inicio <input type="number" min="0" step=".033" value={cue.start.toFixed(3)} onChange={(event) => onUpdate({ start: Math.max(0, Number(event.target.value) || 0) })} /></label><label>Final <input type="number" min="0" step=".033" value={cue.end.toFixed(3)} onChange={(event) => onUpdate({ end: Math.max(0, Number(event.target.value) || 0) })} /></label><button className="small-icon-btn" aria-label="Eliminar subtítulo" title="Eliminar subtítulo" onClick={onRemove}><Trash2 size={12} /></button></div>;
}

function SubtitleTrack({ cues, total, fps, currentTime, selectedId, trackStyle, onSeek, onCreate, onSelect, onUpdate, onRemove }: { cues: SubtitleCue[]; total: number; fps: number; currentTime: number; selectedId: string | null; trackStyle: { minWidth: string }; onSeek: (event: MouseEvent<HTMLDivElement>) => void; onCreate: () => void; onSelect: (cue: SubtitleCue) => void; onUpdate: (id: string, patch: Partial<SubtitleCue>) => void; onRemove: (id: string) => void }) {
  return <div className="timeline-row subtitle-editor-track"><div className="timeline-label"><Captions size={12} /><span className="timeline-label-copy">Subtítulos</span><button className="track-add" aria-label="Añadir subtítulo" title="Añadir subtítulo en el cabezal" onClick={onCreate}>+</button></div><div className="timeline-track" style={trackStyle} onClick={onSeek}>{cues.map((cue) => <SubtitleCueBlock key={cue.id} cue={cue} total={total} fps={fps} selected={cue.id === selectedId} onSelect={() => onSelect(cue)} onUpdate={(patch) => onUpdate(cue.id, patch)} onRemove={() => onRemove(cue.id)} />)}<span className="playhead" style={{ left: `${(currentTime / total) * 100}%` }} /></div></div>;
}

function SubtitleCueBlock({ cue, total, fps, selected, onSelect, onUpdate, onRemove }: { cue: SubtitleCue; total: number; fps: number; selected: boolean; onSelect: () => void; onUpdate: (patch: Partial<SubtitleCue>) => void; onRemove: () => void }) {
  const startEdit = (event: ReactPointerEvent<HTMLElement>, mode: 'move' | 'start' | 'end') => {
    event.preventDefault();
    event.stopPropagation();
    onSelect();
    const track = event.currentTarget.closest('.timeline-track');
    if (!(track instanceof HTMLElement)) return;
    const rect = track.getBoundingClientRect();
    const startX = event.clientX;
    const initialStart = cue.start;
    const initialEnd = cue.end;
    const duration = initialEnd - initialStart;
    const frame = timelineFrameDuration(fps);
    const onMove = (moveEvent: PointerEvent) => {
      const delta = ((moveEvent.clientX - startX) / Math.max(1, rect.width)) * total;
      if (mode === 'move') {
        const nextStart = Math.max(0, Math.min(total - duration, snapTimelineTime(initialStart + delta, fps)));
        onUpdate({ start: nextStart, end: nextStart + duration });
      } else if (mode === 'start') {
        const nextStart = Math.max(0, Math.min(initialEnd - frame, snapTimelineTime(initialStart + delta, fps)));
        onUpdate({ start: nextStart });
      } else {
        const nextEnd = Math.max(initialStart + frame, Math.min(total, snapTimelineTime(initialEnd + delta, fps)));
        onUpdate({ end: nextEnd });
      }
    };
    const onUp = () => { window.removeEventListener('pointermove', onMove); window.removeEventListener('pointerup', onUp); };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp, { once: true });
  };
  return <div className={`element-block subtitle-block editable-clip ${selected ? 'selected' : ''}`} role="button" tabIndex={0} aria-label={`Subtítulo ${cue.text}`} title={`${cue.text} · arrastra para mover, bordes para ajustar`} style={{ left: `${(cue.start / total) * 100}%`, width: `${Math.max(.8, ((cue.end - cue.start) / total) * 100)}%` }} onPointerDown={(event) => startEdit(event, 'move')} onClick={(event) => { event.stopPropagation(); onSelect(); }} onKeyDown={(event) => { if (event.key === 'Delete' || event.key === 'Backspace') { event.preventDefault(); onRemove(); } }}><span className="clip-handle clip-handle-start" onPointerDown={(event) => startEdit(event, 'start')} /><span className="subtitle-clip-label">{cue.text}<small>{cue.start.toFixed(2)}–{cue.end.toFixed(2)} s</small></span><button className="subtitle-delete" aria-label="Eliminar subtítulo" title="Eliminar subtítulo" onClick={(event) => { event.stopPropagation(); onRemove(); }}>×</button><span className="clip-handle clip-handle-end" onPointerDown={(event) => startEdit(event, 'end')} /></div>;
}

function AudioClipBlock({ track, asset, total, fps, selected, onSelect, onUpdate, onDuplicate, onSplit, onRemove, beginHistoryAction, endHistoryAction, onGestureReadout }: { track: Project['audioTracks'][number]; asset?: AudioAsset; total: number; fps: number; selected: boolean; onSelect: () => void; onUpdate: (patch: Partial<Project['audioTracks'][number]>) => void; onDuplicate: () => void; onSplit: () => void; onRemove: () => void; beginHistoryAction: (label: string) => void; endHistoryAction: () => void; onGestureReadout: (value: string | null) => void }) {
  const waveform = track.waveform?.length ? track.waveform : Array.from({ length: 24 }, () => .12);
  const duration = Math.max(.01, track.end - track.start);
  const startEdit = (event: ReactPointerEvent<HTMLElement>, mode: 'move' | 'start' | 'end') => {
    event.stopPropagation();
    event.preventDefault();
    onSelect();
    const trackElement = event.currentTarget.closest('.timeline-track');
    if (!(trackElement instanceof HTMLElement)) return;
    const rect = trackElement.getBoundingClientRect();
    const startX = event.clientX;
    const initialStart = track.start;
    const initialEnd = track.end;
    const initialDuration = initialEnd - initialStart;
    const frame = timelineFrameDuration(fps);
    beginHistoryAction(mode === 'move' ? 'Mover clip de audio' : 'Recortar clip de audio');
    const onMove = (moveEvent: PointerEvent) => {
      const delta = ((moveEvent.clientX - startX) / Math.max(1, rect.width)) * total;
      if (mode === 'move') {
        const nextStart = Math.max(0, Math.min(total - initialDuration, snapTimelineTime(initialStart + delta, fps)));
        onUpdate({ start: nextStart, end: nextStart + initialDuration });
        onGestureReadout(`${track.name} · ${format(nextStart)} · ${format(nextStart + initialDuration)}`);
      } else if (mode === 'start') {
        const nextStart = Math.max(0, Math.min(initialEnd - frame, snapTimelineTime(initialStart + delta, fps)));
        onUpdate({ start: nextStart, clipOffset: Math.max(0, (track.clipOffset ?? 0) + (nextStart - initialStart) * (track.speed ?? 1)) });
        onGestureReadout(`${track.name} · inicio ${format(nextStart)}`);
      } else {
        const nextEnd = Math.max(initialStart + frame, Math.min(total, snapTimelineTime(initialEnd + delta, fps)));
        onUpdate({ end: nextEnd });
        onGestureReadout(`${track.name} · duración ${(nextEnd - initialStart).toFixed(2)} s`);
      }
    };
    const onUp = () => { window.removeEventListener('pointermove', onMove); window.removeEventListener('pointerup', onUp); endHistoryAction(); onGestureReadout(null); };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp, { once: true });
  };
  const fadeInWidth = Math.min(100, ((track.fadeIn ?? 0) / duration) * 100);
  const fadeOutWidth = Math.min(100, ((track.fadeOut ?? 0) / duration) * 100);
  return <span className={`audio-block ${selected ? 'selected ' : ''}${track.muted ? 'is-muted ' : ''}${track.solo ? 'is-solo' : ''}`} style={{ left: `${(track.start / total) * 100}%`, width: `${Math.max(.8, (duration / total) * 100)}%` }} role="button" tabIndex={0} onPointerDown={(event) => startEdit(event, 'move')} onClick={(event) => { event.stopPropagation(); onSelect(); }} onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); onSelect(); } }} title={`${track.name} · ${track.start.toFixed(1)}s–${track.end.toFixed(1)}s · arrastra para mover, bordes para recortar`}><span className="audio-fade-mark audio-fade-in" style={{ width: `${fadeInWidth}%` }} /><span className="audio-fade-mark audio-fade-out" style={{ width: `${fadeOutWidth}%` }} /><span className="clip-handle clip-handle-start" onPointerDown={(event) => { event.stopPropagation(); startEdit(event, 'start'); }} /><AudioLines size={9} /><span className="audio-clip-label">{asset?.name ?? track.name}</span><span className="audio-clip-waveform">{waveform.map((value, index) => <i key={index} style={{ height: `${Math.max(12, Math.round(value * 100))}%` }} />)}</span><input className="audio-clip-volume" aria-label={`Volumen ${track.name}`} title={`Volumen ${track.name}`} type="range" min="0" max="1" step=".01" value={track.volume} onPointerDown={(event) => event.stopPropagation()} onChange={(event) => onUpdate({ volume: Number(event.target.value) })} /><button className="audio-clip-toggle" title={track.muted ? 'Activar pista' : 'Silenciar pista'} aria-label={track.muted ? `Activar ${track.name}` : `Silenciar ${track.name}`} onClick={(event) => { event.stopPropagation(); onUpdate({ muted: !track.muted }); }}>{track.muted ? <VolumeX size={9} /> : <Volume2 size={9} />}</button><button className={`audio-clip-solo ${track.solo ? 'active' : ''}`} title="Solo" aria-label={`Solo ${track.name}`} onClick={(event) => { event.stopPropagation(); onUpdate({ solo: !track.solo }); }}>S</button><button className="audio-clip-toggle" title="Dividir en el cabezal" aria-label={`Dividir ${track.name}`} onClick={(event) => { event.stopPropagation(); onSplit(); }}><Scissors size={9} /></button><button className="audio-clip-toggle" title="Duplicar clip" aria-label={`Duplicar ${track.name}`} onClick={(event) => { event.stopPropagation(); onDuplicate(); }}><Copy size={9} /></button><button className="audio-clip-toggle" title="Eliminar clip" aria-label={`Eliminar ${track.name}`} onClick={(event) => { event.stopPropagation(); onRemove(); }}><Trash2 size={9} /></button><span className="clip-handle clip-handle-end" onPointerDown={(event) => { event.stopPropagation(); startEdit(event, 'end'); }} /></span>;
}

function ElementTrack({ label, icon, kind, project, total, currentTime, sceneStart, selectedElementId, selectedElementIds, setSelectedScene, setSelectedElements, setCurrentTime, seek, moveTimelineElement, trimTimelineElement, beginHistoryAction, endHistoryAction, onGestureReadout, onToggleVisibility, onToggleLocked, collapsed, onToggleCollapsed, trackStyle, snapEnabled }: { label: string; icon: ReactNode; kind: ElementKind; project: Project; total: number; currentTime: number; sceneStart: (sceneId: string) => number; selectedElementId: string | null; selectedElementIds: string[]; setSelectedScene: (id: string) => void; setSelectedElements: (ids: string[]) => void; setCurrentTime: (value: number) => void; seek: (event: MouseEvent<HTMLDivElement>) => void; moveTimelineElement: (sceneId: string, elementId: string, requestedStart: number, fps?: number) => void; trimTimelineElement: (sceneId: string, elementId: string, edge: 'start' | 'end', requestedTime: number, fps?: number) => void; beginHistoryAction: (label: string) => void; endHistoryAction: () => void; onGestureReadout: (value: string | null) => void; onToggleVisibility: () => void; onToggleLocked: () => void; collapsed: boolean; onToggleCollapsed: () => void; trackStyle: { minWidth: string }; snapEnabled: boolean }) {
  const elements = project.scenes.flatMap((scene) => scene.elements.filter((element) => element.kind === kind));
  const allVisible = elements.length > 0 && elements.every((element) => element.visible !== false);
  const allLocked = elements.length > 0 && elements.every((element) => element.locked);
  return <div className={'timeline-row ' + (collapsed ? 'is-collapsed' : '')}><div className="timeline-label"><button className="track-collapse" aria-label={collapsed ? 'Expandir ' + label : 'Contraer ' + label} onClick={onToggleCollapsed}>{collapsed ? <ChevronRight size={11} /> : <ChevronDown size={11} />}</button><span className="track-label-icon">{icon}</span><span className="timeline-label-copy">{label}</span><span className="track-controls"><button title={allVisible ? 'Ocultar ' + label.toLowerCase() : 'Mostrar ' + label.toLowerCase()} aria-label={allVisible ? 'Ocultar ' + label.toLowerCase() : 'Mostrar ' + label.toLowerCase()} onClick={(event) => { event.stopPropagation(); onToggleVisibility(); }}>{allVisible ? <Eye size={11} /> : <EyeOff size={11} />}</button><button title={allLocked ? 'Desbloquear ' + label.toLowerCase() : 'Bloquear ' + label.toLowerCase()} aria-label={allLocked ? 'Desbloquear ' + label.toLowerCase() : 'Bloquear ' + label.toLowerCase()} onClick={(event) => { event.stopPropagation(); onToggleLocked(); }}>{allLocked ? <LockKeyhole size={11} /> : <Unlock size={11} />}</button></span></div>{!collapsed && <div className="timeline-track" style={trackStyle} onClick={seek}>{project.scenes.flatMap((scene) => scene.elements.filter((element) => element.kind === kind).map((element) => <ElementBlock key={element.id} element={element} asset={element.kind === 'media' ? project.mediaAssets?.find((candidate) => candidate.id === element.assetId) : undefined} sceneId={scene.id} sceneElements={scene.elements} sceneOffset={sceneStart(scene.id)} sceneDuration={scene.duration} currentTime={currentTime} offset={sceneStart(scene.id)} total={total} fps={project.fps} selected={selectedElementIds.includes(element.id) || element.id === selectedElementId} selectedElementIds={selectedElementIds} snapEnabled={snapEnabled} onSelect={(additive = false) => { setSelectedScene(scene.id); if (!additive) { setSelectedElements([element.id]); } else { const current = selectedElementIds.filter((id) => scene.elements.some((item) => item.id === id)); setSelectedElements(current.includes(element.id) ? current.filter((id) => id !== element.id) : [...current, element.id]); } setCurrentTime(sceneStart(scene.id) + element.start); }} moveTimelineElement={moveTimelineElement} trimTimelineElement={trimTimelineElement} beginHistoryAction={beginHistoryAction} endHistoryAction={endHistoryAction} onGestureReadout={onGestureReadout} />))}<span className="playhead" style={{ left: ((currentTime / total) * 100) + '%' }} /></div>}</div>;
}

function ElementBlock({ element, asset, sceneId, sceneElements, sceneOffset, sceneDuration, currentTime, offset, total, fps, selected, selectedElementIds, snapEnabled, onSelect, moveTimelineElement, trimTimelineElement, beginHistoryAction, endHistoryAction, onGestureReadout }: { element: TimelineElement; asset?: MediaAsset; sceneId: string; sceneElements: TimelineElement[]; sceneOffset: number; sceneDuration: number; currentTime: number; offset: number; total: number; fps: number; selected: boolean; selectedElementIds: string[]; snapEnabled: boolean; onSelect: (additive?: boolean) => void; moveTimelineElement: (sceneId: string, elementId: string, requestedStart: number, fps?: number) => void; trimTimelineElement: (sceneId: string, elementId: string, edge: 'start' | 'end', requestedTime: number, fps?: number) => void; beginHistoryAction: (label: string) => void; endHistoryAction: () => void; onGestureReadout: (value: string | null) => void }) {
  const suppressClick = useRef(false);
  const startEdit = (event: ReactPointerEvent<HTMLElement>, mode: 'move' | 'start' | 'end') => {
    if (event.shiftKey || event.ctrlKey || event.metaKey) return;
    event.stopPropagation();
    event.preventDefault();
    if (!selectedElementIds.includes(element.id)) onSelect(false);
    if (element.locked) return;
    const track = event.currentTarget.closest('.timeline-track');
    if (!(track instanceof HTMLElement)) return;
    const trackRect = track.getBoundingClientRect();
    const startX = event.clientX;
    const initialStart = element.start;
    const initialEnd = element.end;
    const selected = selectedElementIds.includes(element.id)
      ? sceneElements.filter((item) => selectedElementIds.includes(item.id) && !item.locked)
      : [element];
    const moving = selected.some((item) => item.id === element.id) ? selected : [element];
    const movingIds = new Set(moving.map((item) => item.id));
    const guides = [0, sceneDuration, currentTime - sceneOffset, ...sceneElements.filter((item) => !movingIds.has(item.id)).flatMap((item) => [item.start, item.end])];
    const frame = timelineFrameDuration(fps);
    beginHistoryAction(mode === 'move' ? (moving.length > 1 ? 'Mover clips seleccionados' : 'Mover clip') : 'Recortar clip');
    let didMove = false;
    const onMove = (moveEvent: PointerEvent) => {
      const pixelDelta = moveEvent.clientX - startX;
      if (Math.abs(pixelDelta) > 2) didMove = true;
      const delta = (pixelDelta / Math.max(1, trackRect.width)) * total;
      const requestedEdge = (mode === 'start' ? initialStart : initialEnd) + delta;
      const snap = snapTimelineToGuide(requestedEdge, fps, snapEnabled ? guides : [], Math.max(frame, (total / Math.max(1, trackRect.width)) * 7));
      if (mode === 'move') {
        const plan = planTimelineGroupMove(sceneElements, selectedElementIds.includes(element.id) ? selectedElementIds : [element.id], element.id, initialStart + delta, sceneDuration, fps, snapEnabled ? guides : [], Math.max(frame, (total / Math.max(1, trackRect.width)) * 7));
        plan.moves.forEach((move) => moveTimelineElement(sceneId, move.id, move.start, fps));
        const snapText = plan.guide !== undefined ? ' · SNAP ' + format(sceneOffset + plan.guide) : '';
        onGestureReadout((plan.moves.length > 1 ? plan.moves.length + ' clips' : element.name) + ' · inicio ' + format(sceneOffset + initialStart + plan.delta) + snapText);
      } else {
        trimTimelineElement(sceneId, element.id, mode, snap.time, fps);
        const snapText = snap.guide !== undefined ? ' · SNAP ' + format(sceneOffset + snap.guide) : '';
        onGestureReadout(element.name + ' · ' + (mode === 'start' ? 'inicio ' : 'final ') + format(sceneOffset + snap.time) + snapText);
      }
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      endHistoryAction();
      onGestureReadout(null);
      if (didMove) {
        suppressClick.current = true;
        window.setTimeout(() => { suppressClick.current = false; }, 0);
      }
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp, { once: true });
  };
  const clipType = element.kind === 'media' ? (asset?.kind ?? 'media') : element.kind;
  const clipDuration = Math.max(0, element.end - element.start);
  return <div data-timeline-element-id={element.id} className={'element-block editable-clip ' + (element.kind === 'media' ? 'media-clip ' : '') + (selected ? 'selected ' : '') + (element.locked ? 'is-locked ' : '') + (element.visible === false ? 'is-hidden' : '')} role="button" tabIndex={0} aria-label={element.name + ', ' + clipType + ', ' + clipDuration.toFixed(2) + ' segundos'} title={element.name + ' · ' + clipType + ' · arrastra para mover, bordes para recortar'} style={{ left: (((offset + element.start) / total) * 100) + '%', width: Math.max(.7, ((element.end - element.start) / total) * 100) + '%' }} onPointerDown={(event) => startEdit(event, 'move')} onClick={(event) => { if (suppressClick.current) return; onSelect(event.shiftKey || event.ctrlKey || event.metaKey); }} onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); onSelect(); } }}><span className="clip-handle clip-handle-start" onPointerDown={(event) => startEdit(event, 'start')} /><span className="clip-label"><strong>{element.name}</strong><small>{clipType} · {clipDuration.toFixed(2)} s</small></span><span className="clip-handle clip-handle-end" onPointerDown={(event) => startEdit(event, 'end')} /></div>;
}
