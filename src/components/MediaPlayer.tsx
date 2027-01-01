import { useEffect, useRef, useState } from 'react';
import { Camera, Maximize2, Pause, Play, Repeat, RotateCcw, RotateCw, Square, Volume2, VolumeX } from 'lucide-react';
import { resolveMediaSource } from '../lib/mediaStorage';

export interface PlayableMedia {
  name: string;
  kind: 'video' | 'image' | 'audio';
  mimeType?: string;
  dataUrl?: string;
  storageKey?: string;
  duration?: number;
  fps?: number;
  variableFrameRate?: boolean;
  width?: number;
  height?: number;
}

interface MediaPlayerProps {
  asset?: PlayableMedia | null;
  onCaptureFrame?: (blob: Blob, time: number) => void | Promise<void>;
  compact?: boolean;
}

const formatTime = (value: number): string => {
  if (!Number.isFinite(value)) return '00:00';
  const minutes = Math.floor(value / 60);
  const seconds = Math.floor(value % 60);
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
};

export function MediaPlayer({ asset, onCaptureFrame, compact = false }: MediaPlayerProps) {
  const mediaRef = useRef<HTMLVideoElement | HTMLAudioElement | HTMLImageElement>(null);
  const [source, setSource] = useState<string | null>(null);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(false);
  const [loop, setLoop] = useState(false);
  const [volume, setVolume] = useState(1);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(asset?.duration ?? 0);
  const [speed, setSpeed] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let disposed = false;
    let release: (() => void) | undefined;
    setSource(null);
    setError(null);
    setPlaying(false);
    setCurrentTime(0);
    setDuration(asset?.duration ?? 0);
    if (!asset) return undefined;
    setLoading(true);
    void resolveMediaSource(asset.dataUrl, asset.storageKey).then((resolved) => {
      if (disposed) { resolved?.revoke(); return; }
      if (!resolved) { setError('El recurso local no está disponible en IndexedDB.'); setLoading(false); return; }
      release = resolved.revoke;
      setSource(resolved.url);
      setLoading(false);
    }).catch((reason: unknown) => {
      if (!disposed) { setError(reason instanceof Error ? reason.message : 'No se pudo resolver el recurso local.'); setLoading(false); }
    });
    return () => { disposed = true; release?.(); };
  }, [asset?.dataUrl, asset?.storageKey, asset?.name]);

  useEffect(() => {
    const media = mediaRef.current;
    if (!media || asset?.kind === 'image') return undefined;
    const mediaElement = media as HTMLMediaElement;
    const onTime = () => setCurrentTime(mediaElement.currentTime);
    const onLoaded = () => setDuration(Number.isFinite(mediaElement.duration) ? mediaElement.duration : asset?.duration ?? 0);
    const onPlay = () => setPlaying(true);
    const onPause = () => setPlaying(false);
    const onEnded = () => setPlaying(false);
    media.addEventListener('timeupdate', onTime);
    media.addEventListener('loadedmetadata', onLoaded);
    media.addEventListener('play', onPlay);
    media.addEventListener('pause', onPause);
    media.addEventListener('ended', onEnded);
    return () => { media.removeEventListener('timeupdate', onTime); media.removeEventListener('loadedmetadata', onLoaded); media.removeEventListener('play', onPlay); media.removeEventListener('pause', onPause); media.removeEventListener('ended', onEnded); };
  }, [source, asset?.kind, asset?.duration]);

  const togglePlay = () => {
    const media = mediaRef.current;
    if (!media || asset?.kind === 'image') return;
    const mediaElement = media as HTMLMediaElement;
    if (mediaElement.paused) void mediaElement.play().catch(() => setError('El navegador bloqueó la reproducción hasta una interacción.'));
    else mediaElement.pause();
  };
  const seek = (offset: number) => {
    const media = mediaRef.current;
    if (!media || asset?.kind === 'image') return;
    const mediaElement = media as HTMLMediaElement;
    mediaElement.currentTime = Math.max(0, Math.min(duration || mediaElement.duration || 0, mediaElement.currentTime + offset));
    setCurrentTime(mediaElement.currentTime);
  };
  const setPosition = (value: number) => {
    const media = mediaRef.current;
    if (!media || asset?.kind === 'image') return;
    (media as HTMLMediaElement).currentTime = value;
    setCurrentTime(value);
  };
  const setMediaVolume = (value: number) => {
    setVolume(value);
    const media = mediaRef.current;
    if (media && 'volume' in media) media.volume = value;
  };
  const toggleMute = () => {
    const media = mediaRef.current;
    if (media && 'muted' in media) media.muted = !muted;
    setMuted((value) => !value);
  };
  const toggleLoop = () => {
    const media = mediaRef.current;
    if (media && 'loop' in media) media.loop = !loop;
    setLoop((value) => !value);
  };
  const stop = () => {
    const media = mediaRef.current as HTMLMediaElement | null;
    if (!media) return;
    media.pause();
    media.currentTime = 0;
    setCurrentTime(0);
  };
  const changeSpeed = (value: number) => {
    setSpeed(value);
    const media = mediaRef.current;
    if (media && 'playbackRate' in media) media.playbackRate = value;
  };
  const captureFrame = async () => {
    if (!onCaptureFrame || !mediaRef.current || !asset || asset.kind === 'audio') return;
    const media = mediaRef.current;
    const width = asset.kind === 'image' ? (media as HTMLImageElement).naturalWidth || asset.width || 640 : (media as HTMLVideoElement).videoWidth || asset.width || 640;
    const height = asset.kind === 'image' ? (media as HTMLImageElement).naturalHeight || asset.height || 360 : (media as HTMLVideoElement).videoHeight || asset.height || 360;
    if (!width || !height) return;
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d');
    if (!context) return;
    context.drawImage(media as CanvasImageSource, 0, 0, width, height);
    await new Promise<void>((resolve) => canvas.toBlob((blob) => { if (blob) void Promise.resolve(onCaptureFrame(blob, currentTime)).finally(resolve); else resolve(); }, 'image/jpeg', .88));
  };
  const enterFullscreen = () => {
    const node = mediaRef.current;
    if (node && 'requestFullscreen' in node) void node.requestFullscreen();
  };
  const step = asset?.fps && !asset.variableFrameRate ? 1 / asset.fps : 0;
  const canControl = Boolean(source && asset && asset.kind !== 'image');

  if (!asset) return <div className="media-player media-player-empty"><span>Selecciona un recurso para previsualizarlo.</span></div>;
  return <div className={`media-player ${compact ? 'compact' : ''}`} data-testid="media-player">
    <div className="media-player-stage">
      {loading && <span className="media-player-status">Resolviendo recurso local…</span>}
      {!loading && error && <span className="media-player-status error">{error}</span>}
      {!loading && !error && source && asset.kind === 'video' && <video ref={mediaRef as React.RefObject<HTMLVideoElement>} src={source} preload="metadata" playsInline onError={() => setError('Este contenedor o códec no se puede reproducir directamente en el navegador.')} />}
      {!loading && !error && source && asset.kind === 'audio' && <audio ref={mediaRef as React.RefObject<HTMLAudioElement>} src={source} preload="metadata" onError={() => setError('Este formato de audio no se puede reproducir directamente en el navegador.')} />}
      {!loading && !error && source && asset.kind === 'image' && <img ref={mediaRef as React.RefObject<HTMLImageElement>} src={source} alt={asset.name} />}
      {!loading && !error && !source && <span className="media-player-status">Sin referencia local.</span>}
    </div>
    <div className="media-player-header"><span>{asset.name}</span><small>{asset.kind.toUpperCase()} · {asset.mimeType ?? 'tipo desconocido'}</small></div>
    {asset.kind !== 'image' && <>
      <input className="media-player-progress" aria-label="Posición del recurso" type="range" min={0} max={duration || 0} step="0.01" value={Math.min(currentTime, duration || 0)} disabled={!canControl} onChange={(event) => setPosition(Number(event.target.value))} />
      <div className="media-player-controls">
        <button className="small-icon-btn" title="Detener" onClick={stop} disabled={!canControl}><Square size={12} /></button>
        <button className="small-icon-btn" title="Retroceder 5 segundos" onClick={() => seek(-5)} disabled={!canControl}><RotateCcw size={14} /></button>
        <button className="media-player-play" onClick={togglePlay} disabled={!canControl} aria-label={playing ? 'Pausar' : 'Reproducir'}>{playing ? <Pause size={15} /> : <Play size={15} />}</button>
        <button className="small-icon-btn" title="Avanzar 5 segundos" onClick={() => seek(5)} disabled={!canControl}><RotateCw size={14} /></button>
        <span className="media-player-time">{formatTime(currentTime)} / {formatTime(duration)}</span>
        <select aria-label="Velocidad de reproducción" value={speed} onChange={(event) => changeSpeed(Number(event.target.value))}><option value={0.5}>0.5×</option><option value={1}>1×</option><option value={1.25}>1.25×</option><option value={1.5}>1.5×</option><option value={2}>2×</option></select>
        <button className="small-icon-btn" title={muted ? 'Activar sonido' : 'Silenciar'} onClick={toggleMute} disabled={!canControl}>{muted ? <VolumeX size={14} /> : <Volume2 size={14} />}</button>
        <button className={`small-icon-btn ${loop ? 'active' : ''}`} title={loop ? 'Desactivar bucle' : 'Activar bucle'} onClick={toggleLoop} disabled={!canControl}><Repeat size={14} /></button>
        <input aria-label="Volumen" type="range" min={0} max={1} step=".01" value={muted ? 0 : volume} onChange={(event) => setMediaVolume(Number(event.target.value))} disabled={!canControl} />
      </div>
      <div className="media-player-subcontrols">
        <span>{step ? `Paso ${step.toFixed(3)} s` : asset.variableFrameRate ? 'VFR · paso exacto desactivado' : 'Fotograma no disponible'}</span>
        <div className="button-row"><button className="btn btn-quiet" onClick={() => seek(-step)} disabled={!step || !canControl}><RotateCcw size={12} /> Frame −</button><button className="btn btn-quiet" onClick={() => seek(step)} disabled={!step || !canControl}>Frame + <RotateCw size={12} /></button><button className="btn btn-quiet" onClick={() => void captureFrame()} disabled={!onCaptureFrame || !source || asset.kind === 'audio'}><Camera size={12} /> Capturar frame</button><button className="btn btn-quiet" onClick={enterFullscreen} disabled={!source}><Maximize2 size={12} /> Pantalla</button></div>
      </div>
    </>}
    {asset.kind === 'image' && <div className="media-player-subcontrols"><span>Imagen local · {asset.width && asset.height ? `${asset.width}×${asset.height}` : 'dimensiones no disponibles'}</span><button className="btn btn-quiet" onClick={() => void captureFrame()} disabled={!onCaptureFrame || !source}><Camera size={12} /> Usar como thumbnail</button></div>}
  </div>;
}
