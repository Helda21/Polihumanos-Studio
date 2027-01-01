import { useEffect, useMemo, useRef, useState } from 'react';
import { Archive, AudioLines, Check, CheckCircle2, Copy, Download, FileAudio, FileVideo, Film, Grid2X2, HardDrive, Heart, Image, Info, List, MoreHorizontal, RefreshCw, Search, ShieldCheck, SlidersHorizontal, Trash2, Upload, WandSparkles, X } from 'lucide-react';
import { CANONICAL_STUDIO_ORIGIN, getMediaBlob, mediaReference, mediaStorageKey, putMediaBlob, resolveMediaSource, estimateMediaStorage } from '../lib/mediaStorage';
import { formatBytes, inspectMediaFile, sanitizeFileName, SUPPORTED_MEDIA_ACCEPT } from '../lib/mediaMetadata';
import { cancelMediaJob, createMediaJob, fetchMediaArtifact, getMediaDiagnostics, inspectMediaBlob, type MediaDiagnostics, type MediaJob, type MediaJobState, type MediaOperation, waitForMediaJob } from '../lib/mediaProcessing';
import { makeId } from '../lib/id';
import { useStudioStore } from '../store/useStudioStore';
import type { AudioAsset, ImportedAsset, MediaAsset, Project } from '../types/project';
import { MediaPlayer, type PlayableMedia } from './MediaPlayer';

type VaultCategory = 'all' | 'videos' | 'images' | 'audio' | 'recordings' | 'generated' | 'favorites';
type VaultView = 'grid' | 'list';
type SortMode = 'recent' | 'name' | 'size' | 'duration';
type VaultItem = { key: string; kind: 'video' | 'image' | 'audio'; asset: MediaAsset | ImportedAsset | AudioAsset };

interface QueueItem {
  id: string;
  assetId: string;
  assetName: string;
  operation: MediaOperation;
  state: MediaJobState;
  progress: number;
  message: string;
  jobId?: string;
  settings: Record<string, unknown>;
  error?: string;
}

const categoryLabels: Record<VaultCategory, string> = { all: 'Todos', videos: 'Vídeos', images: 'Imágenes', audio: 'Audio', recordings: 'Grabaciones', generated: 'Generados', favorites: 'Favoritos' };
const operationLabels: Record<MediaOperation, string> = { thumbnail: 'Thumbnail', frame: 'Frame', mosaic: 'Mosaico', 'extract-audio': 'Extraer audio', convert: 'Convertir', proxy: 'Proxy', 'normalize-audio': 'Normalizar' };

const isStoredMediaAsset = (asset: VaultItem['asset']): asset is MediaAsset => 'importedAt' in asset;
const assetName = (item: VaultItem): string => item.asset.name;
const assetSize = (item: VaultItem): number => item.asset.sizeBytes ?? 0;
const assetDate = (item: VaultItem): string => 'importedAt' in item.asset ? item.asset.importedAt : item.asset.createdAt;
const assetDuration = (item: VaultItem): number => 'duration' in item.asset && item.asset.duration ? item.asset.duration : 0;
const itemIsFavorite = (item: VaultItem): boolean => Boolean(item.asset.favorite);

const toPlayable = (item: VaultItem | undefined): PlayableMedia | null => {
  if (!item) return null;
  const asset = item.asset;
  if (isStoredMediaAsset(asset)) {
    if (asset.kind === 'video') {
      const media = asset;
      return { name: media.name, kind: 'video', mimeType: media.mimeType, storageKey: media.storageKey, dataUrl: media.dataUrl, duration: media.duration, fps: media.fps, variableFrameRate: media.variableFrameRate, width: media.width, height: media.height };
    }
    if (asset.kind === 'image') {
      const image = asset;
      return { name: image.name, kind: 'image', mimeType: image.mimeType, storageKey: image.storageKey, dataUrl: image.dataUrl, width: image.width, height: image.height };
    }
    const audio = asset;
    return { name: audio.name, kind: 'audio', mimeType: audio.mimeType, storageKey: audio.storageKey, dataUrl: audio.dataUrl, duration: audio.duration };
  }
  if (item.kind === 'video') {
    const media = asset as unknown as MediaAsset;
    return { name: media.name, kind: 'video', mimeType: media.mimeType, storageKey: media.storageKey, dataUrl: media.dataUrl, duration: media.duration, fps: media.fps, variableFrameRate: media.variableFrameRate, width: media.width, height: media.height };
  }
  if (item.kind === 'image') {
    const image = asset as ImportedAsset;
    return { name: image.name, kind: 'image', mimeType: image.mimeType, storageKey: image.storageKey, dataUrl: image.dataUrl, width: image.width, height: image.height };
  }
  const audio = asset as AudioAsset;
  return { name: audio.name, kind: 'audio', mimeType: audio.mimeType, storageKey: audio.storageKey, dataUrl: audio.dataUrl, duration: audio.duration };
};

export function MediaVault() {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [category, setCategory] = useState<VaultCategory>('all');
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState<SortMode>('recent');
  const [view, setView] = useState<VaultView>('grid');
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [storage, setStorage] = useState<{ usage?: number; quota?: number }>({});
  const [diagnostics, setDiagnostics] = useState<MediaDiagnostics | null>(null);
  const [queue, setQueue] = useState<QueueItem[]>([]);
  const { projects, currentProjectId, updateAsset, duplicateAsset, toggleAssetFavorite, removeAsset, addAudioAsset, updateAudioAsset, duplicateAudioAsset, toggleAudioAssetFavorite, removeAudioAsset, addMediaAsset, updateMediaAsset, duplicateMediaAsset, toggleMediaAssetFavorite, removeMediaAsset, showNotice } = useStudioStore();
  const project = projects.find((item) => item.id === currentProjectId);

  const refreshStorage = () => { void estimateMediaStorage().then(setStorage); };
  useEffect(() => { refreshStorage(); void getMediaDiagnostics().then(setDiagnostics).catch(() => setDiagnostics(null)); }, [projects.length]);

  const items = useMemo<VaultItem[]>(() => {
    if (!project) return [];
    return [
      ...(project.mediaAssets ?? []).map((asset) => ({ key: `${asset.kind}:${asset.id}`, kind: asset.kind as VaultItem['kind'], asset })),
      ...project.assets.map((asset) => ({ key: `image:${asset.id}`, kind: 'image' as const, asset })),
      ...project.audioAssets.map((asset) => ({ key: `audio:${asset.id}`, kind: 'audio' as const, asset })),
    ];
  }, [project]);

  const filteredItems = useMemo(() => {
    const query = search.trim().toLowerCase();
    return items.filter((item) => {
      const asset = item.asset;
      const categoryMatch = category === 'all' || category === 'favorites' && itemIsFavorite(item) || category === 'videos' && item.kind === 'video' || category === 'images' && item.kind === 'image' || category === 'audio' && item.kind === 'audio' || category === 'recordings' && item.kind === 'audio' && (asset as AudioAsset).source === 'recorded' || category === 'generated' && ((item.kind === 'audio' && (asset as AudioAsset).source === 'generated') || (item.kind === 'video' && (asset as MediaAsset).status === 'ready'));
      const queryMatch = !query || `${asset.name} ${asset.originalFileName ?? ''} ${asset.mimeType}`.toLowerCase().includes(query);
      return categoryMatch && queryMatch;
    }).sort((left, right) => {
      if (sort === 'name') return assetName(left).localeCompare(assetName(right));
      if (sort === 'size') return assetSize(right) - assetSize(left);
      if (sort === 'duration') return assetDuration(right) - assetDuration(left);
      return assetDate(right).localeCompare(assetDate(left));
    });
  }, [category, items, search, sort]);

  const selectedItem = items.find((item) => item.key === selectedKey) ?? filteredItems[0];
  useEffect(() => { if (selectedItem && selectedKey !== selectedItem.key) setSelectedKey(selectedItem.key); }, [selectedItem, selectedKey]);
  if (!project) return null;

  const updateQueue = (id: string, patch: Partial<QueueItem>) => setQueue((current) => current.map((item) => item.id === id ? { ...item, ...patch } : item));
  const getProjectAsset = (assetId: string): VaultItem | undefined => items.find((item) => item.asset.id === assetId);

  const persistArtifact = async (asset: MediaAsset, operation: MediaOperation, artifact: Blob, artifactName: string): Promise<string> => {
    const key = mediaStorageKey(project.id, `${asset.id}-${operation}-${Date.now()}`);
    await putMediaBlob(key, artifact, { name: artifactName, createdAt: new Date().toISOString() });
    return key;
  };

  const runOperation = async (item: VaultItem, operation: MediaOperation, settings: Record<string, unknown> = {}, retryQueueId?: string) => {
    const media = item.asset;
    const sourceKey = 'storageKey' in media ? media.storageKey : undefined;
    const source = sourceKey ? await getMediaBlob(sourceKey) : 'dataUrl' in media && media.dataUrl ? dataUrlToBlobSafe(media.dataUrl) : undefined;
    if (!source) throw new Error('El recurso local ya no está disponible.');
    const queueId = retryQueueId ?? makeId('media-job');
    const entry: QueueItem = { id: queueId, assetId: media.id, assetName: media.name, operation, state: 'pending', progress: 0, message: 'Subiendo al motor local…', settings };
    setQueue((current) => retryQueueId ? current.map((old) => old.id === retryQueueId ? entry : old) : [entry, ...current].slice(0, 12));
    try {
      const job = await createMediaJob(source, media.originalFileName ?? media.name, operation, settings);
      updateQueue(queueId, { jobId: job.id, state: job.state, progress: job.progress, message: job.message });
      const completed = await waitForMediaJob(job.id, (update) => updateQueue(queueId, { state: update.state, progress: update.progress, message: update.message, error: update.error ?? undefined }));
      const artifact = await fetchMediaArtifact(completed);
      if (item.kind === 'video' && (operation === 'thumbnail' || operation === 'frame')) {
        const key = await persistArtifact(media as MediaAsset, operation, artifact, completed.artifacts[0].name);
        updateMediaAsset(media.id, { thumbnailKey: key, thumbnailTime: Number(settings.time ?? 0), processingState: 'completed', status: 'ready', processingError: undefined });
      } else if (item.kind === 'video' && operation === 'proxy') {
        const height = Number(settings.height ?? 480);
        const key = await persistArtifact(media as MediaAsset, operation, artifact, completed.artifacts[0].name);
        const proxyKeys = { ...(media as MediaAsset).proxyKeys, [`${height}p`]: key } as MediaAsset['proxyKeys'];
        updateMediaAsset(media.id, { proxyKeys, processingState: 'completed', status: 'ready' });
      } else if (operation === 'extract-audio' || operation === 'normalize-audio' || operation === 'convert' && completed.artifacts[0]?.mimeType.startsWith('audio/')) {
        await addGeneratedAudio(project, media.name, completed, artifact);
      } else if (operation === 'convert' && completed.artifacts[0]?.mimeType.startsWith('video/')) {
        await addGeneratedVideo(project, media.name, completed, artifact);
      }
      updateQueue(queueId, { state: 'completed', progress: 100, message: 'Completado y guardado localmente.' });
      refreshStorage();
      showNotice(`${operationLabels[operation]} listo: ${media.name}.`);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'El procesamiento multimedia falló.';
      updateQueue(queueId, { state: message.includes('cancel') ? 'cancelled' : 'error', progress: 0, message, error: message });
      if (isStoredMediaAsset(media)) updateMediaAsset(media.id, { processingState: message.includes('cancel') ? 'cancelled' : 'error', status: message.includes('cancel') ? 'ready' : 'error', processingError: message });
      showNotice(message);
    }
  };

  const inspectAndPrepareVideo = async (asset: MediaAsset) => {
    const source = await getMediaBlob(asset.storageKey);
    if (!source) throw new Error('El archivo de vídeo no está disponible en IndexedDB.');
    updateMediaAsset(asset.id, { processingState: 'processing', status: 'processing', processingError: undefined });
    try {
      const metadata = await inspectMediaBlob(source, asset.originalFileName);
      updateMediaAsset(asset.id, { mimeType: metadata.mimeType, sizeBytes: metadata.sizeBytes, sha256: metadata.sha256, containerFormat: metadata.containerFormat, width: metadata.width ?? undefined, height: metadata.height ?? undefined, duration: metadata.duration ?? undefined, fps: metadata.fps ?? undefined, variableFrameRate: metadata.variableFrameRate, videoCodec: metadata.videoCodec ?? undefined, audioCodec: metadata.audioCodec ?? undefined, bitrate: metadata.bitrate ?? undefined, aspectRatio: metadata.aspectRatio ?? undefined, orientation: metadata.orientation, rotation: metadata.rotation, hasAudio: metadata.hasAudio, sampleRate: metadata.sampleRate ?? undefined, audioChannels: metadata.audioChannels ?? undefined, status: metadata.kind === 'video' ? 'ready' : 'unsupported', processingState: 'completed' });
      await runOperation({ key: `video:${asset.id}`, kind: 'video', asset }, 'thumbnail', { time: 0, width: 640 });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'No se pudo inspeccionar el vídeo.';
      updateMediaAsset(asset.id, { status: 'error', processingState: 'error', processingError: message });
      showNotice(`${asset.name}: ${message}`);
    }
  };

  const importFiles = async (files: FileList | null) => {
    if (!files?.length) return;
    setBusy(true);
    let imported = 0;
    try {
      for (const originalFile of Array.from(files)) {
        try {
          const file = originalFile.name.toLowerCase().endsWith('.svg') ? new File([sanitizeSvg(await originalFile.text())], originalFile.name, { type: 'image/svg+xml' }) : originalFile;
          const inspected = await inspectMediaFile(file);
          const id = makeId('media');
          const storageKey = mediaStorageKey(project.id, id);
          const blob = file.slice(0, file.size, inspected.mimeType);
          await putMediaBlob(storageKey, blob, { name: sanitizeFileName(file.name), createdAt: new Date().toISOString() });
          if (inspected.kind === 'image') {
            const asset: MediaAsset = { id, name: inspected.name.replace(/\.[^.]+$/, ''), kind: 'image', mimeType: inspected.mimeType, dataUrl: mediaReference(storageKey), storageKey, originalFileName: inspected.name, sizeBytes: inspected.sizeBytes, sha256: inspected.sha256, width: inspected.width, height: inspected.height, importedAt: new Date().toISOString(), status: 'ready', processingState: 'completed' };
            addMediaAsset(asset);
            void inspectMediaBlob(blob, inspected.name).then((metadata) => updateMediaAsset(id, { sizeBytes: metadata.sizeBytes, sha256: metadata.sha256, width: metadata.width ?? asset.width, height: metadata.height ?? asset.height })).catch(() => undefined);
          } else if (inspected.kind === 'audio') {
            const asset: AudioAsset = { id, name: inspected.name.replace(/\.[^.]+$/, ''), kind: 'recording', mimeType: inspected.mimeType, dataUrl: mediaReference(storageKey), storageKey, originalFileName: inspected.name, sizeBytes: inspected.sizeBytes, sha256: inspected.sha256, duration: inspected.duration ?? undefined, source: 'imported', createdAt: new Date().toISOString() };
            addAudioAsset(asset);
            void inspectMediaBlob(blob, inspected.name).then((metadata) => updateAudioAsset(id, { sizeBytes: metadata.sizeBytes, sha256: metadata.sha256, duration: metadata.duration ?? asset.duration, sampleRate: metadata.sampleRate ?? undefined })).catch(() => undefined);
          } else {
            const asset: MediaAsset = { id, name: inspected.name.replace(/\.[^.]+$/, ''), kind: 'video', mimeType: inspected.mimeType, storageKey, originalFileName: inspected.name, sizeBytes: inspected.sizeBytes, sha256: inspected.sha256, width: inspected.width, height: inspected.height, duration: inspected.duration ?? undefined, importedAt: new Date().toISOString(), status: 'processing', processingState: 'processing' };
            addMediaAsset(asset);
            void inspectAndPrepareVideo(asset);
          }
          imported += 1;
        } catch (error) { showNotice(error instanceof Error ? `${originalFile.name}: ${error.message}` : `${originalFile.name}: no se pudo importar.`); }
      }
      if (imported) showNotice(`${imported} recurso(s) guardado(s) en IndexedDB local.`);
      refreshStorage();
    } finally { setBusy(false); }
  };

  const removeItem = (item: VaultItem) => {
    const asset = item.asset;
    const inUse = project.scenes.some((scene) => scene.elements.some((element) => element.assetId === asset.id)) || project.audioTracks.some((track) => track.assetId === asset.id);
    if (inUse) { showNotice(`${asset.name} está en uso; retíralo de la composición antes de eliminarlo.`); return; }
    if (typeof window !== 'undefined' && !window.confirm(`¿Retirar “${asset.name}” del proyecto? El archivo local se conservará.`)) return;
    if (isStoredMediaAsset(asset)) removeMediaAsset(asset.id); else if (item.kind === 'image') removeAsset(asset.id); else removeAudioAsset(asset.id);
    if (selectedKey === item.key) setSelectedKey(null);
    showNotice(`${asset.name} retirado del proyecto. El archivo local se conserva para evitar pérdida de datos.`);
  };

  const renameItem = (item: VaultItem) => {
    const value = typeof window !== 'undefined' ? window.prompt('Nuevo nombre del recurso', item.asset.name) : null;
    if (!value?.trim()) return;
    if (isStoredMediaAsset(item.asset)) updateMediaAsset(item.asset.id, { name: value.trim() }); else if (item.kind === 'image') updateAsset(item.asset.id, { name: value.trim() }); else updateAudioAsset(item.asset.id, { name: value.trim() });
  };
  const toggleFavorite = (item: VaultItem) => { if (isStoredMediaAsset(item.asset)) toggleMediaAssetFavorite(item.asset.id); else if (item.kind === 'image') toggleAssetFavorite(item.asset.id); else toggleAudioAssetFavorite(item.asset.id); };
  const duplicateItem = (item: VaultItem) => { const id = isStoredMediaAsset(item.asset) ? duplicateMediaAsset(item.asset.id) : item.kind === 'image' ? duplicateAsset(item.asset.id) : duplicateAudioAsset(item.asset.id); if (id) showNotice(`${item.asset.name} duplicado lógicamente.`); };

  const exportItem = async (item: VaultItem) => {
    const asset = item.asset;
    const blob = 'storageKey' in asset && asset.storageKey ? await getMediaBlob(asset.storageKey) : 'dataUrl' in asset && asset.dataUrl ? dataUrlToBlobSafe(asset.dataUrl) : undefined;
    if (!blob) { showNotice('No hay datos locales exportables para este recurso.'); return; }
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = sanitizeFileName(asset.originalFileName ?? `${asset.name}.${blob.type.split('/')[1] ?? 'bin'}`);
    anchor.click();
    URL.revokeObjectURL(url);
  };
  const captureThumbnail = async (blob: Blob, time: number) => {
    if (!selectedItem || selectedItem.kind !== 'video') return;
    const key = mediaStorageKey(project.id, `${selectedItem.asset.id}-captured-${Date.now()}`);
    await putMediaBlob(key, blob, { name: `${selectedItem.asset.name}-frame.jpg`, createdAt: new Date().toISOString() });
    updateMediaAsset(selectedItem.asset.id, { thumbnailKey: key, thumbnailTime: time, processingState: 'completed', status: 'ready' });
    showNotice('Frame guardado como thumbnail local.');
  };
  const cancelQueueItem = async (entry: QueueItem) => { if (entry.jobId) { await cancelMediaJob(entry.jobId).catch(() => undefined); updateQueue(entry.id, { state: 'cancelled', message: 'Cancelado por el usuario.' }); } };
  const retryQueueItem = (entry: QueueItem) => { const item = getProjectAsset(entry.assetId); if (item) void runOperation(item, entry.operation, entry.settings, entry.id); };
  const usage = storage.usage && storage.quota ? `${formatBytes(storage.usage)} / ${formatBytes(storage.quota)}` : 'estimación no disponible';

  return <div className="media-vault" data-testid="media-vault-pro">
    <div className="page-header media-vault-header"><div><div className="eyebrow">Hito D.2 · Multimedia Engine</div><h1>Media Vault <span className="title-gradient">Pro</span><span className="accent-dot">.</span></h1><p className="page-description">Inspección, reproducción y procesamiento local de vídeo, imagen y audio. Los originales permanecen en IndexedDB; FFmpeg sólo materializa copias temporales en el motor local.</p></div><div className="button-row"><input ref={input} hidden type="file" multiple accept={SUPPORTED_MEDIA_ACCEPT} onChange={(event) => { void importFiles(event.target.files); event.target.value = ''; }} /><button className="btn btn-primary" disabled={busy} onClick={() => input.current?.click()}><Upload size={14} /> {busy ? 'Importando…' : 'Importar multimedia'}</button></div></div>
    <div className="media-vault-status"><span><HardDrive size={14} /> {usage}</span><span><ShieldCheck size={14} /> Sólo local · sin subida automática</span><span className={diagnostics?.state === 'ready' ? 'is-ready' : ''}><Film size={14} /> Motor: {diagnostics?.state === 'ready' ? 'FFmpeg listo' : diagnostics ? 'FFmpeg no disponible' : 'comprobando…'}</span><span className={typeof window !== 'undefined' && window.location.origin === CANONICAL_STUDIO_ORIGIN ? 'is-ready' : ''}><CheckCircle2 size={14} /> {typeof window === 'undefined' ? CANONICAL_STUDIO_ORIGIN : window.location.origin}</span></div>
    <div className="media-vault-note"><Archive size={15} /><span><strong>Resolver central y transferencia segura.</strong> Las referencias <em>media://</em> se resuelven a object URLs revocables. Para mover un proyecto entre localhost y 127.0.0.1 usa <em>Exportar paquete</em> e <em>Importar paquete</em>; no se borra el origen anterior.</span></div>
    <div className="media-vault-toolbar"><div className="media-vault-categories">{(Object.keys(categoryLabels) as VaultCategory[]).map((value) => <button key={value} className={`library-tab ${category === value ? 'active' : ''}`} onClick={() => setCategory(value)}>{value === 'favorites' && <Heart size={12} />} {categoryLabels[value]} <small>{value === 'all' ? items.length : items.filter((item) => value === 'favorites' ? itemIsFavorite(item) : value === 'videos' ? item.kind === 'video' : value === 'images' ? item.kind === 'image' : value === 'audio' ? item.kind === 'audio' : value === 'recordings' ? item.kind === 'audio' && (item.asset as AudioAsset).source === 'recorded' : value === 'generated' && ((item.kind === 'audio' && (item.asset as AudioAsset).source === 'generated') || item.kind === 'video')).length}</small></button>)}</div><label className="media-vault-search"><Search size={14} /><input aria-label="Buscar recursos multimedia" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Buscar por nombre, formato…" /></label><label className="media-vault-sort"><SlidersHorizontal size={13} /><select aria-label="Ordenar recursos" value={sort} onChange={(event) => setSort(event.target.value as SortMode)}><option value="recent">Más recientes</option><option value="name">Nombre</option><option value="size">Tamaño</option><option value="duration">Duración</option></select></label><div className="media-vault-view"><button className={view === 'grid' ? 'active' : ''} onClick={() => setView('grid')} aria-label="Vista de cuadrícula"><Grid2X2 size={14} /></button><button className={view === 'list' ? 'active' : ''} onClick={() => setView('list')} aria-label="Vista de lista"><List size={14} /></button></div></div>
    <div className={`media-vault-workspace ${selectedItem ? 'has-selection' : ''}`}><section className="media-vault-library"><div className="media-vault-library-heading"><span>{filteredItems.length} recurso(s) visible(s)</span><span>Persistencia local · schema 0.4.0</span></div>{filteredItems.length ? <div className={`media-vault-grid ${view === 'list' ? 'list-view' : ''}`}>{filteredItems.map((item) => <VaultCard key={item.key} item={item} selected={selectedItem?.key === item.key} view={view} onSelect={() => setSelectedKey(item.key)} onFavorite={() => toggleFavorite(item)} onRemove={() => removeItem(item)} />)}</div> : <div className="media-vault-empty"><FileVideo size={28} /><strong>{items.length ? 'No hay coincidencias' : 'Aún no hay multimedia importada'}</strong><span>Admite MP4, MOV, WebM, MKV, AVI, PNG, JPG, WebP, SVG, WAV, MP3, AAC, M4A y OGG.</span></div>}</section>{selectedItem && <aside className="media-vault-inspector"><div className="media-vault-inspector-header"><div><span className="eyebrow">Inspector local</span><h2>{selectedItem.asset.name}</h2></div><button className="small-icon-btn" onClick={() => setSelectedKey(null)} aria-label="Cerrar inspector"><X size={14} /></button></div><MediaPlayer asset={toPlayable(selectedItem)} onCaptureFrame={(blob, time) => captureThumbnail(blob, time)} /><Inspector item={selectedItem} onRename={() => renameItem(selectedItem)} onFavorite={() => toggleFavorite(selectedItem)} onDuplicate={() => duplicateItem(selectedItem)} onExport={() => void exportItem(selectedItem)} onRemove={() => removeItem(selectedItem)} onOperation={(operation, settings) => void runOperation(selectedItem, operation, settings)} /></aside>}</div>
    <ProcessingQueue queue={queue} onCancel={(entry) => void cancelQueueItem(entry)} onRetry={retryQueueItem} />
  </div>;
}

function VaultCard({ item, selected, view, onSelect, onFavorite, onRemove }: { item: VaultItem; selected: boolean; view: VaultView; onSelect: () => void; onFavorite: () => void; onRemove: () => void }) {
  const asset = item.asset;
  return <article className={`media-vault-card ${selected ? 'selected' : ''} ${view === 'list' ? 'list-card' : ''}`} onClick={onSelect} data-testid={`media-card-${asset.id}`}><AssetThumb item={item} /><div className="media-vault-copy"><strong>{asset.name}</strong><span>{item.kind.toUpperCase()} · {asset.mimeType.split('/').pop()?.toUpperCase()} · {formatBytes(assetSize(item))}</span><small>{item.kind === 'video' && (asset as MediaAsset).width && (asset as MediaAsset).height ? `${(asset as MediaAsset).width}×${(asset as MediaAsset).height} · ` : ''}{assetDuration(item) ? `${assetDuration(item).toFixed(2)} s · ` : ''}{'storageKey' in asset ? 'IndexedDB local' : 'inline legado'}</small></div><div className="media-vault-card-actions"><button className="small-icon-btn" onClick={(event) => { event.stopPropagation(); onFavorite(); }} aria-label={`Marcar ${asset.name} como favorita`}><Heart size={13} fill={asset.favorite ? 'currentColor' : 'none'} /></button><button className="small-icon-btn danger" onClick={(event) => { event.stopPropagation(); onRemove(); }} aria-label={`Retirar ${asset.name}`}><Trash2 size={13} /></button></div></article>;
}

function AssetThumb({ item }: { item: VaultItem }) {
  const asset = item.asset;
  const [url, setUrl] = useState<string | null>(null);
  const source = item.kind === 'video' ? undefined : 'dataUrl' in asset ? asset.dataUrl : undefined;
  const storageKey = item.kind === 'video' ? (asset as MediaAsset).thumbnailKey : 'storageKey' in asset ? asset.storageKey : undefined;
  useEffect(() => { let release: (() => void) | undefined; setUrl(null); void resolveMediaSource(source, storageKey).then((resolved) => { if (resolved) { release = resolved.revoke; setUrl(resolved.url); } }).catch(() => undefined); return () => release?.(); }, [source, storageKey]);
  if (url && (item.kind === 'image' || item.kind === 'video')) return <div className="media-vault-thumb"><img src={url} alt="" /></div>;
  return <div className={`media-vault-icon ${item.kind}`}>{item.kind === 'video' ? <FileVideo size={20} /> : item.kind === 'audio' ? <AudioLines size={20} /> : <Image size={20} />}</div>;
}

function Inspector({ item, onRename, onFavorite, onDuplicate, onExport, onRemove, onOperation }: { item: VaultItem; onRename: () => void; onFavorite: () => void; onDuplicate: () => void; onExport: () => void; onRemove: () => void; onOperation: (operation: MediaOperation, settings?: Record<string, unknown>) => void }) {
  const asset = item.asset;
  const media = isStoredMediaAsset(asset) && item.kind === 'video' ? asset : undefined;
  const audio = item.kind === 'audio' ? asset as AudioAsset : undefined;
  return <div className="media-inspector"><div className="media-inspector-actions"><button className="btn btn-secondary" onClick={onRename}><MoreHorizontal size={12} /> Renombrar</button><button className="btn btn-quiet" onClick={onFavorite}><Heart size={12} fill={asset.favorite ? 'currentColor' : 'none'} /> Favorito</button><button className="btn btn-quiet" onClick={onDuplicate}><Copy size={12} /> Duplicar</button><button className="btn btn-quiet" onClick={onExport}><Download size={12} /> Exportar</button><button className="btn btn-quiet danger-text" onClick={onRemove}><Trash2 size={12} /> Retirar</button></div><div className="media-metadata-grid"><Meta label="Tipo" value={`${item.kind} · ${asset.mimeType}`} /><Meta label="Tamaño" value={formatBytes(assetSize(item))} /><Meta label="Origen" value={'storageKey' in asset ? 'IndexedDB local' : 'inline legado'} />{media && <><Meta label="Contenedor" value={media.containerFormat ?? 'pendiente'} /><Meta label="Resolución" value={media.width && media.height ? `${media.width}×${media.height}` : 'pendiente'} /><Meta label="Duración exacta" value={media.duration ? `${media.duration.toFixed(3)} s` : 'pendiente'} /><Meta label="FPS" value={media.fps ? `${media.fps.toFixed(3)}${media.variableFrameRate ? ' · VFR' : ''}` : 'pendiente'} /><Meta label="Códecs" value={`${media.videoCodec ?? '—'}${media.audioCodec ? ` / ${media.audioCodec}` : ''}`} /><Meta label="Audio" value={media.hasAudio ? `${media.sampleRate ?? '?'} Hz · ${media.audioChannels ?? '?'} canales` : 'sin pista'} /><Meta label="Orientación" value={`${media.orientation ?? 'unknown'} · rotación ${media.rotation ?? 0}°`} /><Meta label="Compatibilidad" value={media.status === 'ready' ? 'Listo · navegador/Remotion según formato' : media.processingError ?? media.status} /></>}{audio && <><Meta label="Duración" value={audio.duration ? `${audio.duration.toFixed(3)} s` : 'pendiente'} /><Meta label="Origen de audio" value={`${audio.source} · ${audio.voiceOrigin ?? 'sin voz'}`} /><Meta label="Sample rate" value={audio.sampleRate ? `${audio.sampleRate} Hz` : 'pendiente'} /></>}</div>{item.kind === 'video' && <div className="media-inspector-tools"><span className="eyebrow">Herramientas D.2</span><div className="button-row"><button className="btn btn-quiet" onClick={() => onOperation('thumbnail', { time: media?.thumbnailTime ?? 0, width: 640 })}><RefreshCw size={12} /> Thumbnail</button><button className="btn btn-quiet" onClick={() => onOperation('mosaic', { interval: 2 })}><Grid2X2 size={12} /> Mosaico</button><button className="btn btn-quiet" onClick={() => onOperation('extract-audio', { format: 'wav' })} disabled={!media?.hasAudio}><FileAudio size={12} /> Extraer WAV</button><button className="btn btn-quiet" onClick={() => onOperation('proxy', { height: 480 })}><WandSparkles size={12} /> Proxy 480p</button></div></div>}{item.kind === 'audio' && <div className="media-inspector-tools"><span className="eyebrow">Herramientas D.2</span><div className="button-row"><button className="btn btn-quiet" onClick={() => onOperation('normalize-audio')}><WandSparkles size={12} /> Normalizar WAV</button></div></div>}<p className="media-honest-note"><Info size={13} /> El reproductor indica honestamente si el formato no es nativamente reproducible; la conversión y los proxies se ejecutan mediante el FFmpeg local detectado.</p></div>;
}

function Meta({ label, value }: { label: string; value: string }) { return <div><span>{label}</span><strong>{value}</strong></div>; }

function ProcessingQueue({ queue, onCancel, onRetry }: { queue: QueueItem[]; onCancel: (entry: QueueItem) => void; onRetry: (entry: QueueItem) => void }) {
  if (!queue.length) return null;
  return <section className="media-processing-queue"><div className="media-processing-queue-header"><div><span className="eyebrow">Procesamiento local</span><h2>Cola multimedia</h2></div><span>{queue.filter((item) => item.state === 'processing' || item.state === 'pending').length} activos · concurrencia controlada</span></div><div className="queue-list">{queue.map((item) => <div className="queue-row media-queue-row" key={item.id}><span className={`queue-state ${item.state}`} /><div><strong>{operationLabels[item.operation]} · {item.assetName}</strong><small>{item.error ?? item.message}</small></div><div className="media-queue-progress"><span style={{ width: `${item.progress}%` }} /></div><span>{item.progress}%</span>{item.state === 'pending' || item.state === 'processing' ? <button className="btn btn-quiet" onClick={() => onCancel(item)}><X size={12} /> Cancelar</button> : item.state === 'error' ? <button className="btn btn-quiet" onClick={() => onRetry(item)}><RefreshCw size={12} /> Reintentar</button> : <Check size={13} color="#10b981" />}</div>)}</div></section>;
}

const dataUrlToBlobSafe = (dataUrl: string): Blob => {
  if (!dataUrl.startsWith('data:')) throw new Error('La referencia multimedia requiere una clave de almacenamiento.');
  const [header, payload = ''] = dataUrl.split(',', 2);
  const mimeType = header.match(/^data:([^;]+)/i)?.[1] ?? 'application/octet-stream';
  if (!/;base64/i.test(header)) return new Blob([decodeURIComponent(payload)], { type: mimeType });
  const binary = atob(payload);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
  return new Blob([bytes], { type: mimeType });
};

const sanitizeSvg = (source: string): string => source.replace(/<script[\s\S]*?<\/script>/gi, '').replace(/\son[a-z]+\s*=\s*(['"]).*?\1/gi, '').replace(/javascript:/gi, '').replace(/<foreignObject[\s\S]*?<\/foreignObject>/gi, '');

async function addGeneratedAudio(project: Project, sourceName: string, job: MediaJob, blob: Blob) {
  const artifact = job.artifacts[0];
  const id = makeId('audio');
  const key = mediaStorageKey(project.id, `${id}-generated`);
  await putMediaBlob(key, blob, { name: artifact.name, createdAt: new Date().toISOString() });
  const metadata = artifact.metadata;
  useStudioStore.getState().addAudioAsset({ id, name: `${sourceName} · audio`, kind: 'recording', mimeType: artifact.mimeType, dataUrl: mediaReference(key), storageKey: key, originalFileName: artifact.name, sizeBytes: artifact.sizeBytes, duration: metadata?.duration ?? undefined, source: 'generated', sampleRate: metadata?.sampleRate ?? undefined, createdAt: new Date().toISOString() });
}

async function addGeneratedVideo(project: Project, sourceName: string, job: MediaJob, blob: Blob) {
  const artifact = job.artifacts[0];
  const id = makeId('video');
  const key = mediaStorageKey(project.id, `${id}-generated`);
  await putMediaBlob(key, blob, { name: artifact.name, createdAt: new Date().toISOString() });
  const metadata = artifact.metadata;
  useStudioStore.getState().addMediaAsset({ id, name: `${sourceName} · convertido`, kind: 'video', mimeType: artifact.mimeType, storageKey: key, originalFileName: artifact.name, sizeBytes: artifact.sizeBytes, containerFormat: metadata?.containerFormat, width: metadata?.width ?? undefined, height: metadata?.height ?? undefined, duration: metadata?.duration ?? undefined, fps: metadata?.fps ?? undefined, variableFrameRate: metadata?.variableFrameRate, videoCodec: metadata?.videoCodec ?? undefined, audioCodec: metadata?.audioCodec ?? undefined, hasAudio: metadata?.hasAudio, importedAt: new Date().toISOString(), status: 'ready', processingState: 'completed' });
}
