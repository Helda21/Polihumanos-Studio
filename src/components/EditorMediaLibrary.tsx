import { useEffect, useRef, useState } from 'react';
import type { DragEvent } from 'react';
import { AudioLines, Eye, FileAudio, Film, Plus, Upload } from 'lucide-react';
import { makeId } from '../lib/id';
import { formatBytes, inspectMediaFile, sanitizeFileName, SUPPORTED_MEDIA_ACCEPT } from '../lib/mediaMetadata';
import { inspectMediaBlob } from '../lib/mediaProcessing';
import { inspectAudioBlob } from '../lib/audio';
import { mediaReference, mediaStorageKey, putMediaBlob, resolveMediaSource } from '../lib/mediaStorage';
import type { AudioAsset, AudioTrack, MediaAsset, Project, Scene, TimelineElement } from '../types/project';

export interface EditorMediaLibraryProps {
  project?: Project;
  scene?: Scene;
  currentTime: number;
  selectedLibraryAssetKey: string | null;
  setSelectedLibraryAsset: (key: string | null) => void;
  setSelectedElement: (id: string | null) => void;
  addMediaLayer: (sceneId: string, assetId: string, role?: TimelineElement['mediaRole'], start?: number) => string | null;
  addMediaAsset: (asset: MediaAsset) => void;
  updateMediaAsset: (assetId: string, patch: Partial<MediaAsset>) => void;
  addAudioAsset: (asset: AudioAsset) => void;
  updateAudioAsset: (assetId: string, patch: Partial<AudioAsset>) => void;
  addAudioTrack: (track: AudioTrack) => void;
  onNotice: (message: string) => void;
}

type DropPayload = { kind: 'media' | 'audio'; assetId: string };

export function EditorMediaLibrary({ project, scene, currentTime, selectedLibraryAssetKey, setSelectedLibraryAsset, setSelectedElement, addMediaLayer, addMediaAsset, updateMediaAsset, addAudioAsset, updateAudioAsset, addAudioTrack, onNotice }: EditorMediaLibraryProps) {
  const input = useRef<HTMLInputElement>(null);
  const mediaAssets = project?.mediaAssets ?? [];
  const audioAssets = project?.audioAssets ?? [];

  const importFiles = async (files: FileList | null) => {
    if (!project || !files?.length) return;
    for (const file of Array.from(files)) {
      try {
        const inspected = await inspectMediaFile(file);
        const id = makeId(inspected.kind === 'audio' ? 'audio' : 'media');
        const storageKey = mediaStorageKey(project.id, id);
        const blob = file.slice(0, file.size, inspected.mimeType);
        await putMediaBlob(storageKey, blob, { name: sanitizeFileName(file.name), createdAt: new Date().toISOString() });
        if (inspected.kind === 'audio') {
          addAudioAsset({ id, name: inspected.name.replace(/\.[^.]+$/, ''), kind: 'recording', mimeType: inspected.mimeType, dataUrl: mediaReference(storageKey), storageKey, originalFileName: inspected.name, sizeBytes: inspected.sizeBytes, sha256: inspected.sha256, duration: inspected.duration, source: 'imported', createdAt: new Date().toISOString() });
          void inspectAudioBlob(blob).then((metadata) => updateAudioAsset(id, { duration: metadata.duration ?? inspected.duration, sampleRate: metadata.sampleRate, waveform: metadata.waveform, peak: metadata.peak, silent: metadata.silent })).catch(() => undefined);
          onNotice(`${inspected.name} importado en IndexedDB local.`);
          continue;
        }
        const asset: MediaAsset = { id, name: inspected.name.replace(/\.[^.]+$/, ''), kind: inspected.kind, mimeType: inspected.mimeType, storageKey, dataUrl: mediaReference(storageKey), originalFileName: inspected.name, sizeBytes: inspected.sizeBytes, sha256: inspected.sha256, width: inspected.width, height: inspected.height, duration: inspected.duration, importedAt: new Date().toISOString(), status: inspected.kind === 'image' ? 'ready' : 'processing', processingState: inspected.kind === 'image' ? 'completed' : 'processing', hasAudio: inspected.kind === 'video' ? undefined : false };
        addMediaAsset(asset);
        if (inspected.kind === 'video') {
          void inspectMediaBlob(blob, inspected.name).then((metadata) => updateMediaAsset(id, { mimeType: metadata.mimeType, containerFormat: metadata.containerFormat, width: metadata.width ?? asset.width, height: metadata.height ?? asset.height, duration: metadata.duration ?? asset.duration, fps: metadata.fps ?? undefined, variableFrameRate: metadata.variableFrameRate, videoCodec: metadata.videoCodec ?? undefined, audioCodec: metadata.audioCodec ?? undefined, bitrate: metadata.bitrate ?? undefined, aspectRatio: metadata.aspectRatio ?? undefined, orientation: metadata.orientation, rotation: metadata.rotation, hasAudio: metadata.hasAudio, sampleRate: metadata.sampleRate ?? undefined, audioChannels: metadata.audioChannels ?? undefined, sha256: metadata.sha256 ?? asset.sha256, status: 'ready', processingState: 'completed' })).catch((error) => updateMediaAsset(id, { status: 'error', processingState: 'error', processingError: error instanceof Error ? error.message : 'No se pudo inspeccionar el video.' }));
        }
        onNotice(`${asset.name} importado en IndexedDB local.`);
      } catch (error) {
        onNotice(error instanceof Error ? error.message : 'No se pudo importar el recurso.');
      }
    }
    if (input.current) input.current.value = '';
  };

  return <>
    <div className="asset-group-title">Medios del proyecto · arrastra a la pista correspondiente</div>
    <input ref={input} hidden type="file" accept={SUPPORTED_MEDIA_ACCEPT} multiple onChange={(event) => void importFiles(event.target.files)} />
    <button className="asset-import-dropzone editor-media-dropzone" onClick={() => input.current?.click()} onDragOver={(event) => event.preventDefault()} onDrop={(event) => { event.preventDefault(); void importFiles(event.dataTransfer.files); }}>
      <Upload size={18} /><strong>Importar video, audio o imagen</strong><small>Varios archivos · IndexedDB local · tambien puedes arrastrarlos aqui.</small>
    </button>
    <div className="asset-add-hint"><Film size={13} /> Haz clic para previsualizar. Arrastra un medio a la pista azul o un audio a la pista morada.</div>
    {!mediaAssets.length && !audioAssets.length && <div className="asset-empty"><Film size={22} /><strong>Biblioteca de medios vacia</strong><span>Importa el primer video, audio o imagen para comenzar.</span></div>}
    {mediaAssets.map((asset) => <MediaLibraryCard key={`media:${asset.id}`} asset={asset} scene={scene} selected={selectedLibraryAssetKey === `media:${asset.id}`} setSelectedLibraryAsset={setSelectedLibraryAsset} setSelectedElement={setSelectedElement} addMediaLayer={addMediaLayer} onNotice={onNotice} />)}
    {audioAssets.map((asset) => <AudioLibraryCard key={`audio:${asset.id}`} asset={asset} selected={selectedLibraryAssetKey === `audio:${asset.id}`} setSelectedLibraryAsset={setSelectedLibraryAsset} currentTime={currentTime} project={project} addAudioTrack={addAudioTrack} onNotice={onNotice} />)}
  </>;
}

function MediaLibraryCard({ asset, scene, selected, setSelectedLibraryAsset, setSelectedElement, addMediaLayer, onNotice }: { asset: MediaAsset; scene?: Scene; selected: boolean; setSelectedLibraryAsset: (key: string | null) => void; setSelectedElement: (id: string | null) => void; addMediaLayer: EditorMediaLibraryProps['addMediaLayer']; onNotice: (message: string) => void }) {
  const select = () => setSelectedLibraryAsset(`media:${asset.id}`);
  const add = () => {
    if (!scene) return;
    const elementId = addMediaLayer(scene.id, asset.id, asset.kind === 'image' ? 'overlay' : 'main');
    if (elementId) { setSelectedElement(elementId); onNotice(`${asset.name} añadido a la línea de tiempo.`); }
  };
  return <article className={`media-layer-card media-library-card ${selected ? 'is-selected' : ''}`} draggable onDragStart={(event) => setDragPayload(event, { kind: 'media', assetId: asset.id })} onClick={select} title="Haz clic para previsualizar o arrastra a la pista de medios">
    <div className="media-layer-thumb"><StoredMediaPreview asset={asset} /></div>
    <div className="media-layer-copy"><strong>{asset.name}</strong><small>{asset.kind} · {formatBytes(asset.sizeBytes)}{asset.duration ? ` · ${asset.duration.toFixed(2)} s` : ''}</small><small>{asset.status === 'ready' ? 'Listo para editar' : asset.status === 'error' ? 'Error de lectura' : 'Procesando metadatos'}</small></div>
    <div className="media-layer-actions"><button className="layer-action" onClick={(event) => { event.stopPropagation(); add(); }} title="Añadir a la línea de tiempo"><Plus size={11} /> Añadir</button><button className="layer-action" onClick={(event) => { event.stopPropagation(); select(); }} title="Previsualizar medio"><Eye size={11} /></button></div>
  </article>;
}

function AudioLibraryCard({ asset, selected, setSelectedLibraryAsset, currentTime, project, addAudioTrack, onNotice }: { asset: AudioAsset; selected: boolean; setSelectedLibraryAsset: (key: string | null) => void; currentTime: number; project?: Project; addAudioTrack: (track: AudioTrack) => void; onNotice: (message: string) => void }) {
  const select = () => setSelectedLibraryAsset(`audio:${asset.id}`);
  const add = () => {
    if (!project) return;
    const start = Math.max(0, Math.min(Math.max(0, project.duration - .1), currentTime));
    addAudioTrack({ id: makeId('audio-track'), name: asset.name, type: 'voice', assetId: asset.id, volume: 1, start, end: Math.min(project.duration, start + Math.max(.1, asset.duration ?? 5)), speed: 1, fadeIn: .15, fadeOut: .25, sourceKind: asset.source });
    onNotice(`${asset.name} añadido a la pista de audio.`);
  };
  return <article className={`media-layer-card media-library-card ${selected ? 'is-selected' : ''}`} draggable onDragStart={(event) => setDragPayload(event, { kind: 'audio', assetId: asset.id })} onClick={select} title="Haz clic para escuchar o arrastra a la pista de audio">
    <div className="media-layer-thumb audio-thumb"><StoredMediaPreview asset={asset} /></div>
    <div className="media-layer-copy"><strong>{asset.name}</strong><small>audio · {formatBytes(asset.sizeBytes ?? 0)}{asset.duration ? ` · ${asset.duration.toFixed(2)} s` : ''}</small><small>Importado localmente</small></div>
    <div className="media-layer-actions"><button className="layer-action" onClick={(event) => { event.stopPropagation(); add(); }} title="Añadir a la línea de tiempo"><Plus size={11} /> Añadir</button><button className="layer-action" onClick={(event) => { event.stopPropagation(); select(); }} title="Seleccionar audio"><AudioLines size={11} /></button></div>
  </article>;
}

function StoredMediaPreview({ asset }: { asset: MediaAsset | AudioAsset }) {
  const [source, setSource] = useState<string>();
  useEffect(() => {
    let cancelled = false;
    let release: (() => void) | undefined;
    void resolveMediaSource(asset.dataUrl, asset.storageKey).then((resolved) => {
      if (!resolved) return;
      if (cancelled) resolved.revoke(); else { release = resolved.revoke; setSource(resolved.url); }
    });
    return () => { cancelled = true; release?.(); };
  }, [asset.dataUrl, asset.storageKey]);
  if (asset.kind === 'image' && source) return <img src={source} alt="" />;
  if (asset.kind === 'video' && source) return <video src={source} muted preload="metadata" />;
  if (asset.kind === 'audio' && source) return <audio src={source} controls preload="metadata" onClick={(event) => event.stopPropagation()} />;
  return asset.kind === 'audio' ? <FileAudio size={18} /> : <Film size={18} />;
}

function setDragPayload(event: DragEvent, payload: DropPayload) {
  event.dataTransfer.effectAllowed = 'copy';
  event.dataTransfer.setData('application/x-polihumanos-media', JSON.stringify(payload));
}
