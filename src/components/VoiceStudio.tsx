import { useEffect, useRef, useState } from 'react';
import { AudioLines, CircleStop, Copy, Download, FileAudio, Heart, Mic, Pause, Pencil, Play, Search, ShieldCheck, Square, Trash2, Upload, UserRound, Volume2, WandSparkles } from 'lucide-react';
import { inspectAudioBlob } from '../lib/audio';
import { makeId } from '../lib/id';
import { generateLocalVoice, localAIAudioUrl, waitForLocalAIJob } from '../lib/localAi';
import { normalizeNarrationText } from '../lib/scriptAudio';
import { useStudioStore } from '../store/useStudioStore';
import type { AudioAsset, AudioAssetKind, AudioTrack, VoiceProfile } from '../types/project';
import { LocalAIManager, useLocalAIStatus } from './LocalAIManager';

type VoiceTab = 'library' | 'recordings' | 'profiles';
type RecorderState = 'idle' | 'recording' | 'paused';

const acceptedAudio = 'audio/*,.mp3,.wav,.m4a,.ogg,.webm';

const fileToDataUrl = (file: Blob): Promise<string> => new Promise((resolve, reject) => {
  const reader = new FileReader();
  reader.onload = () => resolve(String(reader.result));
  reader.onerror = () => reject(reader.error ?? new Error('No se pudo leer el archivo.'));
  reader.readAsDataURL(file);
});

const formatDuration = (seconds?: number) => {
  if (!seconds) return 'duración pendiente';
  const minutes = Math.floor(seconds / 60).toString().padStart(2, '0');
  const rest = Math.floor(seconds % 60).toString().padStart(2, '0');
  return `${minutes}:${rest}`;
};

const providerLabel = (profile: VoiceProfile) => profile.provider.startsWith('local-') ? 'Perfil local' : 'Proveedor externo';

export function VoiceStudio() {
  const { projects, currentProjectId, addAudioAsset, removeAudioAsset, updateAudioAsset, duplicateAudioAsset, toggleAudioAssetFavorite, addAudioTrack, updateVoiceProfile, toggleVoiceFavorite, updateProject, showNotice } = useStudioStore();
  const project = projects.find((item) => item.id === currentProjectId);
  const [tab, setTab] = useState<VoiceTab>('library');
  const [importKind, setImportKind] = useState<AudioAssetKind>('voice');
  const [recorderState, setRecorderState] = useState<RecorderState>('idle');
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [draftText, setDraftText] = useState('¡Hola! Soy Poli, tu compañero en el conocimiento.');
  const [selectedProfileId, setSelectedProfileId] = useState('voice-poli-local');
  const [selectedVoiceId, setSelectedVoiceId] = useState('em_alex');
  const [selectedCharacterId, setSelectedCharacterId] = useState('poli');
  const [generationSpeed, setGenerationSpeed] = useState(1);
  const [generationVolume, setGenerationVolume] = useState(1);
  const [pauseBefore, setPauseBefore] = useState(0);
  const [pauseAfter, setPauseAfter] = useState(0);
  const [voiceSearch, setVoiceSearch] = useState('');
  const [favoriteOnly, setFavoriteOnly] = useState(false);
  const [generationState, setGenerationState] = useState<'idle' | 'generating' | 'completed' | 'error'>('idle');
  const [generationProgress, setGenerationProgress] = useState(0);
  const [lastGeneratedAsset, setLastGeneratedAsset] = useState<AudioAsset | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const scriptInput = useRef<HTMLInputElement>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);
  const recordingStartedAt = useRef(0);
  const localAI = useLocalAIStatus();

  useEffect(() => {
    if (recorderState !== 'recording') return undefined;
    const timer = window.setInterval(() => setRecordingSeconds((value) => value + 1), 1000);
    return () => window.clearInterval(timer);
  }, [recorderState]);

  useEffect(() => () => {
    recorderRef.current?.stop();
    streamRef.current?.getTracks().forEach((track) => track.stop());
  }, []);

  if (!project) return null;
  const audioAssets = project.audioAssets ?? [];
  const recordings = audioAssets.filter((asset) => asset.kind === 'recording');
  const kokoroProvider = localAI.status.providers.find((provider) => provider.id === 'local-kokoro');
  const modelVoices = [...new Set(kokoroProvider?.voices.length ? kokoroProvider.voices : ['ef_dora', 'em_alex', 'em_santa'])];
  const visibleModelVoices = modelVoices.filter((voice) => voice.toLocaleLowerCase().includes(voiceSearch.toLocaleLowerCase()) && (!favoriteOnly || project.favoriteVoiceIds?.includes(voice)));
  const visibleAssets = audioAssets.filter((asset) => (tab === 'recordings' ? asset.kind === 'recording' : true) && asset.name.toLocaleLowerCase().includes(voiceSearch.toLocaleLowerCase()) && (!favoriteOnly || asset.favorite));
  const generatedHistory = audioAssets.filter((asset) => asset.source === 'generated').slice().sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const addAssetToTimeline = (asset: AudioAsset) => {
    const type: AudioTrack['type'] = asset.kind === 'music' ? 'music' : asset.kind === 'effect' ? 'effect' : 'voice';
    const start = Math.min(project.duration, Math.max(0, pauseBefore));
    const duration = asset.duration ?? project.duration;
    addAudioTrack({ id: makeId('audio'), name: asset.name, type, assetId: asset.id, source: asset.dataUrl, sourceKind: asset.source, volume: generationVolume, start, end: Math.min(project.duration, start + duration), speed: generationSpeed, fadeIn: .15, fadeOut: .25, pauseBefore, pauseAfter, waveform: asset.waveform, characterId: asset.characterId ?? (selectedCharacterId ? selectedCharacterId as AudioTrack['characterId'] : undefined), instanceId: asset.instanceId });
    showNotice(`${asset.name} añadido a la línea de tiempo con waveform real.`);
  };

  const importAudio = async (file: File) => {
    const dataUrl = await fileToDataUrl(file);
    const inspection = await inspectAudioBlob(file);
    const asset: AudioAsset = { id: makeId('audio-asset'), name: file.name, kind: importKind, mimeType: file.type || 'audio/mpeg', dataUrl, duration: inspection.duration, sampleRate: inspection.sampleRate, waveform: inspection.waveform, peak: inspection.peak, silent: inspection.silent, sizeBytes: file.size, createdAt: new Date().toISOString(), source: 'imported', voiceOrigin: 'imported' };
    addAudioAsset(asset);
    showNotice(inspection.silent ? `${file.name} guardado, pero parece silencioso.` : `${file.name} guardado en la biblioteca de audio.`);
  };

  const importScript = async (file: File) => {
    setDraftText(await file.text());
    showNotice(`Guion ${file.name} cargado en el editor de texto.`);
  };

  const generateNarration = async (profileId = selectedProfileId, sourceText = draftText, modelVoice = selectedVoiceId) => {
    const profile = profileId ? project.voiceProfiles.find((item) => item.id === profileId) : undefined;
    const provider = profile?.provider ?? 'local-kokoro';
    const voice = profile?.voiceId ?? modelVoice;
    const speed = profile?.speed ?? generationSpeed;
    if (!sourceText.trim() || !voice) { showNotice('Escribe un texto y selecciona una voz.'); return; }
    if (provider !== 'local-kokoro' && provider !== 'local-piper') { showNotice('Los proveedores externos permanecen deshabilitados hasta configurar credenciales.'); return; }
    if (localAI.status.connection !== 'online') { showNotice('Inicia el Local AI Engine para generar audio real.'); return; }
    setGenerationState('generating');
    setGenerationProgress(0);
    try {
      const narrationText = normalizeNarrationText(sourceText.trim(), profile?.pronunciation);
      const job = await generateLocalVoice({ text: narrationText, provider, voice, speed, pronunciation: profile?.pronunciation });
      const completed = await waitForLocalAIJob(job.id, (update) => setGenerationProgress(update.progress));
      const response = await fetch(localAIAudioUrl(completed.id));
      if (!response.ok) throw new Error('El motor terminó, pero no entregó el WAV.');
      const blob = await response.blob();
      const inspection = await inspectAudioBlob(blob);
      if (completed.silent || inspection.silent) throw new Error('El WAV generado fue detectado como silencioso.');
      const dataUrl = await fileToDataUrl(blob);
      const asset: AudioAsset = { id: makeId('generated-audio'), name: `${profile?.name ?? `Kokoro · ${voice}`} · ${new Date().toLocaleTimeString()}`, kind: 'voice', mimeType: 'audio/wav', dataUrl, duration: inspection.duration ?? completed.duration, sampleRate: inspection.sampleRate ?? completed.sampleRate, waveform: inspection.waveform, peak: inspection.peak || completed.peak, silent: false, sizeBytes: blob.size, createdAt: new Date().toISOString(), source: 'generated', text: sourceText.trim(), provider, jobId: completed.id, voiceId: voice, voiceOrigin: profile ? 'profile' : 'model', voiceProfileId: profile?.id, characterId: profile?.characterId ?? (selectedCharacterId ? selectedCharacterId as AudioAsset['characterId'] : undefined), favorite: false };
      addAudioAsset(asset);
      setLastGeneratedAsset(asset);
      setGenerationState('completed');
      showNotice(`WAV real de ${voice} generado, inspeccionado y guardado en la biblioteca.`);
    } catch (error) {
      setGenerationState('error');
      showNotice(error instanceof Error ? error.message : 'La generación local no se pudo completar.');
    }
  };

  const generateProfileTest = (profile: VoiceProfile) => {
    const sample = profile.characterId === 'poli' ? 'Hola, soy Poli. Estoy listo para proteger el conocimiento.' : `Hola, esta es una prueba local de la voz ${profile.name}.`;
    setSelectedProfileId(profile.id);
    setDraftText(sample);
    void generateNarration(profile.id, sample);
  };

  const downloadMp3 = async (asset: AudioAsset) => {
    if (!asset.jobId) { showNotice('El MP3 local sólo puede exportarse para jobs generados por Kokoro en este servicio.'); return; }
    try {
      const response = await fetch(localAIAudioUrl(asset.jobId, 'mp3'));
      if (!response.ok) throw new Error('FFmpeg local no pudo exportar el MP3.');
      const url = URL.createObjectURL(await response.blob());
      const link = document.createElement('a'); link.href = url; link.download = `${asset.name.replace(/[^\w\-]+/g, '_')}.mp3`; link.click(); URL.revokeObjectURL(url);
    } catch (error) { showNotice(error instanceof Error ? error.message : 'No se pudo descargar el MP3.'); }
  };

  const renameAsset = (asset: AudioAsset) => {
    const name = window.prompt('Nuevo nombre del asset', asset.name)?.trim();
    if (name) updateAudioAsset(asset.id, { name });
  };

  const startRecording = async () => {
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') { showNotice('Este navegador no permite grabación de micrófono local.'); return; }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = ['audio/webm;codecs=opus', 'audio/webm', 'audio/ogg'].find((candidate) => MediaRecorder.isTypeSupported(candidate));
      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      streamRef.current = stream; recorderRef.current = recorder; chunksRef.current = []; recordingStartedAt.current = Date.now();
      recorder.ondataavailable = (event) => { if (event.data.size) chunksRef.current.push(event.data); };
      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        void fileToDataUrl(blob).then(async (dataUrl) => {
          const inspection = await inspectAudioBlob(blob);
          const asset: AudioAsset = { id: makeId('recording'), name: `Grabación ${new Date().toLocaleTimeString()}`, kind: 'recording', mimeType: blob.type || 'audio/webm', dataUrl, duration: inspection.duration ?? Math.max(1, (Date.now() - recordingStartedAt.current) / 1000), sampleRate: inspection.sampleRate, waveform: inspection.waveform, peak: inspection.peak, silent: inspection.silent, sizeBytes: blob.size, createdAt: new Date().toISOString(), source: 'recorded', voiceOrigin: 'recording' };
          addAudioAsset(asset); showNotice('Grabación guardada en la biblioteca local.');
        });
        stream.getTracks().forEach((track) => track.stop()); streamRef.current = null; recorderRef.current = null; setRecorderState('idle'); setRecordingSeconds(0);
      };
      recorder.start(); setRecorderState('recording'); showNotice('Grabando desde el micrófono local…');
    } catch { showNotice('No se pudo acceder al micrófono. Revisa el permiso del navegador.'); }
  };
  const togglePauseRecording = () => { const recorder = recorderRef.current; if (!recorder) return; if (recorder.state === 'recording') { recorder.pause(); setRecorderState('paused'); } else if (recorder.state === 'paused') { recorder.resume(); setRecorderState('recording'); } };
  const stopRecording = () => { if (recorderRef.current && recorderRef.current.state !== 'inactive') recorderRef.current.stop(); };

  return <div className="voice-page">
    <div className="page-header"><div><div className="eyebrow">Hito A · Voice Studio Pro</div><h1>Voice Studio<span className="accent-dot">.</span></h1><p className="page-description">Biblioteca visual de voces, generación local verificable, grabaciones y clips editables sin fingir modelos emocionales independientes.</p></div><div className="voice-privacy-note"><ShieldCheck size={15} /><span>Los archivos permanecen en este navegador.</span></div></div>
    <div className="voice-summary"><div><strong>{audioAssets.length}</strong><span>assets de audio</span></div><div><strong>{recordings.length}</strong><span>grabaciones</span></div><div><strong>{project.voiceProfiles.length}</strong><span>perfiles / personajes</span></div><div><strong>{modelVoices.length}</strong><span>modelos instalados</span></div></div>
    <section className="voice-card" style={{ marginBottom: 16 }}><div className="voice-card-header"><div><span className="eyebrow">Catálogo real · Kokoro-82M ONNX</span><h2>Biblioteca de voces</h2></div><div className="provider-chip active"><span className="status-dot" />{kokoroProvider?.state === 'ready' ? 'Modelo verificado' : 'Conecta Local AI'}</div></div><div className="voice-card-body"><div className="voice-library-toolbar"><label className="voice-search"><Search size={14} /><input aria-label="Buscar voces y assets" value={voiceSearch} onChange={(event) => setVoiceSearch(event.target.value)} placeholder="Buscar voz, asset o texto…" /></label><button className={`btn ${favoriteOnly ? 'btn-primary' : 'btn-quiet'}`} onClick={() => setFavoriteOnly((value) => !value)}><Heart size={13} /> Favoritos</button></div><div className="voice-model-grid">{visibleModelVoices.map((voice) => <article className={`voice-model-card ${selectedVoiceId === voice && !selectedProfileId ? 'selected' : ''}`} key={voice}><div className="voice-model-avatar"><WandSparkles size={18} /></div><div><strong>{voice}</strong><small>Modelo · local-kokoro · español</small></div><button className="small-icon-btn" aria-label={`Marcar ${voice} como favorita`} onClick={() => toggleVoiceFavorite(voice)}><Heart size={13} fill={project.favoriteVoiceIds?.includes(voice) ? 'currentColor' : 'none'} /></button><button className="btn btn-secondary" onClick={() => { setSelectedProfileId(''); setSelectedVoiceId(voice); }}>Usar</button><button className="btn btn-quiet" disabled={generationState === 'generating' || localAI.status.connection !== 'online'} onClick={() => { setSelectedProfileId(''); setSelectedVoiceId(voice); void generateNarration('', `Hola, soy Poli. Esta es una muestra real de la voz ${voice}.`, voice); }}><Play size={12} /> Probar</button></article>)}</div><p className="voice-honest-note">Las voces listadas vienen del endpoint del proveedor instalado. Kokoro controla voz, idioma y velocidad; las emociones y el lip-sync se editan como comportamiento visual, no como modelos inventados.</p></div></section>
    <div className="voice-workspace"><section className="voice-card voice-recorder-card"><div className="voice-card-header"><div><span className="eyebrow">Grabación</span><h2>Grabar voz personal</h2></div><div className={`voice-record-indicator ${recorderState !== 'idle' ? 'live' : ''}`}><span />{recorderState === 'idle' ? 'Listo' : recorderState === 'paused' ? 'En pausa' : 'Grabando'}</div></div><div className="voice-recorder-body"><div className="voice-mic-orb"><Mic size={27} /><span>{recordingStateDuration(recorderState, recordingSeconds)}s</span></div><p>Registra una referencia o una narración y conserva su waveform y diagnóstico de silencio.</p><div className="button-row"><button className="btn btn-primary" onClick={recorderState === 'idle' ? startRecording : stopRecording}>{recorderState === 'idle' ? <><Mic size={13} /> Iniciar grabación</> : <><Square size={13} /> Detener</>}</button>{recorderState !== 'idle' && <button className="btn btn-secondary" onClick={togglePauseRecording}>{recorderState === 'paused' ? <><Play size={13} /> Continuar</> : <><Pause size={13} /> Pausar</>}</button>}</div></div></section><section className="voice-card voice-import-card"><div className="voice-card-header"><div><span className="eyebrow">Importación</span><h2>Audio local</h2></div><FileAudio size={18} /></div><p className="voice-muted">MP3, WAV, M4A, OGG o WebM. Cada archivo conserva su fuente y no se sobreescribe.</p><div className="voice-import-controls"><select aria-label="Tipo de audio" value={importKind} onChange={(event) => setImportKind(event.target.value as AudioAssetKind)}><option value="voice">Voz</option><option value="music">Música</option><option value="effect">Efecto</option></select><input ref={fileInput} hidden type="file" accept={acceptedAudio} onChange={(event) => { const file = event.target.files?.[0]; if (file) void importAudio(file); event.target.value = ''; }} /><button className="btn btn-secondary" onClick={() => fileInput.current?.click()}><Upload size={13} /> Importar audio</button></div></section></div>
    <div className="voice-workspace voice-generation-workspace"><section className="voice-card voice-script-card"><div className="voice-card-header"><div><span className="eyebrow">Generación secuencial local</span><h2>Texto, voz y clip</h2></div><AudioLines size={18} /></div><textarea className="voice-script-editor" aria-label="Texto de narración" value={draftText} onChange={(event) => setDraftText(event.target.value)} placeholder="Escribe una narración o un diálogo…" /><div className="voice-script-controls"><select aria-label="Perfil de voz para generar" value={selectedProfileId} onChange={(event) => setSelectedProfileId(event.target.value)}><option value="">Voz de modelo: {selectedVoiceId}</option>{project.voiceProfiles.map((profile) => <option key={profile.id} value={profile.id}>{profile.name} · {profile.voiceId}</option>)}</select><select aria-label="Voz del personaje" value={selectedCharacterId} onChange={(event) => setSelectedCharacterId(event.target.value)}><option value="">Sin personaje</option>{project.characters.map((character) => <option key={character.id} value={character.id}>{character.name}</option>)}</select><input ref={scriptInput} hidden type="file" accept=".txt,text/plain" onChange={(event) => { const file = event.target.files?.[0]; if (file) void importScript(file); event.target.value = ''; }} /><button className="btn btn-quiet" onClick={() => scriptInput.current?.click()}><Upload size={12} /> TXT</button><button className="btn btn-primary" disabled={generationState === 'generating' || localAI.status.connection !== 'online'} onClick={() => void generateNarration()}><Volume2 size={12} /> {generationState === 'generating' ? `Generando ${generationProgress}%` : 'Generar WAV local'}</button></div><div className="voice-generation-options"><label>Velocidad <output>{generationSpeed.toFixed(2)}×</output><input type="range" min=".5" max="2" step=".05" value={generationSpeed} onChange={(event) => setGenerationSpeed(Number(event.target.value))} /></label><label>Volumen del clip <output>{Math.round(generationVolume * 100)}%</output><input type="range" min="0" max="1" step=".01" value={generationVolume} onChange={(event) => setGenerationVolume(Number(event.target.value))} /></label><label>Pausa inicial <output>{pauseBefore.toFixed(1)}s</output><input type="range" min="0" max="3" step=".1" value={pauseBefore} onChange={(event) => setPauseBefore(Number(event.target.value))} /></label><label>Pausa final <output>{pauseAfter.toFixed(1)}s</output><input type="range" min="0" max="3" step=".1" value={pauseAfter} onChange={(event) => setPauseAfter(Number(event.target.value))} /></label></div>{generationState === 'generating' && <div className="voice-generation-progress"><span style={{ width: `${generationProgress}%` }} /></div>}{lastGeneratedAsset && <div className="voice-generated-preview"><div><strong>Último resultado verificado</strong><small>{formatDuration(lastGeneratedAsset.duration)} · {lastGeneratedAsset.sampleRate ?? '—'} Hz · pico {Math.round((lastGeneratedAsset.peak ?? 0) * 100)}% · {lastGeneratedAsset.voiceId}</small></div><Waveform values={lastGeneratedAsset.waveform} /><audio controls preload="metadata" src={lastGeneratedAsset.dataUrl} /><div className="voice-asset-actions"><button className="btn btn-quiet" onClick={() => addAssetToTimeline(lastGeneratedAsset)}><Play size={12} /> Añadir al timeline</button><a className="btn btn-quiet" href={lastGeneratedAsset.dataUrl} download={`${lastGeneratedAsset.name}.wav`}><Download size={12} /> WAV</a><button className="btn btn-quiet" onClick={() => void downloadMp3(lastGeneratedAsset)}><Download size={12} /> MP3 real</button></div></div>}</section><LocalAIManager {...localAI} /></div>
    <section className="voice-card audio-mixer-card"><div className="voice-card-header"><div><span className="eyebrow">Mezcla y reproducción</span><h2>Audio Mixer</h2></div><Volume2 size={18} /></div><div className="audio-mixer-grid"><label>Volumen maestro <output>{Math.round((project.audioMix?.masterVolume ?? 1) * 100)}%</output><input type="range" min="0" max="1" step=".01" value={project.audioMix?.masterVolume ?? 1} onChange={(event) => updateProject({ audioMix: { ...(project.audioMix ?? { masterVolume: 1, normalize: true, ducking: true, duckingAmount: .35, maxPeak: .98 }), masterVolume: Number(event.target.value) } })} /></label><label className="audio-check"><input type="checkbox" checked={project.audioMix?.normalize ?? true} onChange={(event) => updateProject({ audioMix: { ...(project.audioMix ?? { masterVolume: 1, normalize: true, ducking: true, duckingAmount: .35, maxPeak: .98 }), normalize: event.target.checked } })} /> Normalización preventiva</label><label className="audio-check"><input type="checkbox" checked={project.audioMix?.ducking ?? true} onChange={(event) => updateProject({ audioMix: { ...(project.audioMix ?? { masterVolume: 1, normalize: true, ducking: true, duckingAmount: .35, maxPeak: .98 }), ducking: event.target.checked } })} /> Ducking de música durante voces</label><label>Reducción de ducking <output>{Math.round((project.audioMix?.duckingAmount ?? .35) * 100)}%</output><input type="range" min="0" max=".8" step=".01" value={project.audioMix?.duckingAmount ?? .35} onChange={(event) => updateProject({ audioMix: { ...(project.audioMix ?? { masterVolume: 1, normalize: true, ducking: true, duckingAmount: .35, maxPeak: .98 }), duckingAmount: Number(event.target.value) } })} /></label></div><p className="voice-honest-note">La reproducción del editor y el render de Remotion usan las fuentes reales guardadas en los assets; sin WAV/MP3 no se simula audio.</p></section>
    <div className="voice-tabs">{([['library', 'Biblioteca', AudioLines], ['recordings', 'Grabaciones', CircleStop], ['profiles', 'Perfiles de voz', UserRound] ] as const).map(([id, label, Icon]) => <button key={id} className={`library-tab ${tab === id ? 'active' : ''}`} onClick={() => setTab(id)}><Icon size={13} style={{ verticalAlign: 'middle', marginRight: 5 }} />{label}</button>)}</div>
    {tab !== 'profiles' && <section className="voice-assets-grid">{visibleAssets.map((asset) => <article className="voice-asset-card" key={asset.id}><div className="voice-asset-top"><div className="voice-asset-icon"><Volume2 size={17} /></div><div><strong>{asset.name}</strong><small>{asset.kind} · {formatDuration(asset.duration)} · {asset.voiceOrigin ?? (asset.source === 'recorded' ? 'grabación' : asset.source === 'generated' ? 'generado localmente' : 'importado')}{asset.voiceId ? ` · ${asset.voiceId}` : ''}{asset.silent ? ' · SILENCIOSO' : ''}</small></div><button className="small-icon-btn" aria-label="Favorito" onClick={() => toggleAudioAssetFavorite(asset.id)}><Heart size={13} fill={asset.favorite ? 'currentColor' : 'none'} /></button></div><Waveform values={asset.waveform} /><audio controls preload="metadata" src={asset.dataUrl} /><div className="voice-asset-actions"><button className="btn btn-quiet" onClick={() => addAssetToTimeline(asset)}><Play size={12} /> Añadir a escena</button><a className="btn btn-quiet" href={asset.dataUrl} download={asset.name}><Download size={12} /> WAV</a>{asset.jobId && <button className="btn btn-quiet" onClick={() => void downloadMp3(asset)}><Download size={12} /> MP3</button>}<button className="btn btn-quiet" title="Duplicar asset" onClick={() => duplicateAudioAsset(asset.id)}><Copy size={12} /></button><button className="btn btn-quiet" title="Renombrar asset" onClick={() => renameAsset(asset)}><Pencil size={12} /></button><button className="btn btn-quiet danger-text" onClick={() => removeAudioAsset(asset.id)}><Trash2 size={12} /></button></div></article>)}{visibleAssets.length === 0 && <div className="voice-empty">Todavía no hay archivos que coincidan con el filtro.</div>}</section>}
    {tab === 'profiles' && <section className="voice-profiles-grid">{project.voiceProfiles.map((profile) => <article className="voice-profile-card" key={profile.id}><div className="voice-profile-top"><div className="voice-profile-avatar"><UserRound size={18} /></div><div><strong>{profile.name}</strong><small>{profile.language.toUpperCase()} · {profile.accent ?? 'Acento por definir'}</small></div><span className="voice-provider-tag">{providerLabel(profile)}</span></div><p>{profile.license}</p><div className="voice-profile-controls"><label>Personaje<select value={profile.characterId ?? ''} onChange={(event) => updateVoiceProfile(profile.id, { characterId: event.target.value ? event.target.value as VoiceProfile['characterId'] : undefined })}><option value="">Sin asignar</option>{project.characters.map((character) => <option key={character.id} value={character.id}>{character.name}</option>)}</select></label><label>Velocidad <output>{profile.speed.toFixed(2)}×</output><input type="range" min=".5" max="2" step=".05" value={profile.speed} onChange={(event) => updateVoiceProfile(profile.id, { speed: Number(event.target.value) })} /></label><label>Volumen <output>{Math.round(profile.volume * 100)}%</output><input type="range" min="0" max="1" step=".01" value={profile.volume} onChange={(event) => updateVoiceProfile(profile.id, { volume: Number(event.target.value) })} /></label><button className="btn btn-secondary" disabled={generationState === 'generating' || localAI.status.connection !== 'online' || !profile.provider.startsWith('local-')} onClick={() => generateProfileTest(profile)}><Volume2 size={12} /> Generar prueba</button></div><small className="voice-honest-note">Identidad editable sobre una voz compartida: {profile.voiceId}. No se crea un modelo independiente.</small></article>)}</section>}
    <section className="voice-card" style={{ marginTop: 16 }}><div className="voice-card-header"><div><span className="eyebrow">Historial de generación</span><h2>Últimos WAV locales</h2></div><AudioLines size={17} /></div><div className="voice-history-list">{generatedHistory.slice(0, 8).map((asset) => <div className="voice-history-row" key={asset.id}><span className="status-dot" /><strong>{asset.name}</strong><span>{asset.voiceId ?? 'voz de perfil'} · {formatDuration(asset.duration)}</span><button className="btn btn-quiet" onClick={() => addAssetToTimeline(asset)}><Play size={12} /> Timeline</button></div>)}{!generatedHistory.length && <p className="voice-muted">La generación completada aparecerá aquí con su job, waveform y diagnóstico.</p>}</div></section>
    <div className="voice-disclaimer"><ShieldCheck size={14} /><span>Estado honesto: voces Kokoro reales, WAV no silencioso, MP3 convertido localmente, perfiles de identidad, historial y edición básica de clips. Las voces externas sólo aparecen cuando se configura su proveedor.</span></div>
  </div>;
}

function recordingStateDuration(state: RecorderState, seconds: number) { return state === 'idle' ? 0 : seconds; }

function Waveform({ values = [] }: { values?: number[] }) {
  return <div className="audio-waveform" aria-label={values.length ? 'Forma de onda calculada desde el archivo' : 'Forma de onda pendiente'}>{(values.length ? values : Array.from({ length: 48 }, () => .08)).map((value, index) => <span key={index} style={{ height: `${Math.max(8, Math.round(value * 100))}%`, opacity: values.length ? .45 + value * .55 : .22 }} />)}</div>;
}
