import { useEffect, useMemo, useState } from 'react';
import { Download, Film, Headphones, LibraryBig, Mic2, MonitorPlay, Play, Save, Sparkles, WandSparkles } from 'lucide-react';
import { sceneSettings } from '../data/library';
import { inspectAudioBlob } from '../lib/audio';
import { buildAIVideoProject, getAIVideoDirectionProfile, getAIVideoSceneAtTime, isDirectedAIVideoProject, isHistoricalEpisode, parseAIVideoPrompt, type AIVideoFormat, type AIVideoGesture, type AIVideoMotionIntensity } from '../lib/aiVideoPlan';
import { fileToDataUrl } from '../lib/browserFiles';
import { hydrateProjectMedia } from '../lib/mediaStorage';
import { generateLocalVoice, localAIAudioUrl, waitForLocalAIJob } from '../lib/localAi';
import { splitNarrationIntoChunks } from '../lib/subtitleTiming';
import { prepareSpanishNarration, recommendedSpanishVoiceSpeed } from '../lib/ttsNaturalness';
import { useStudioStore } from '../store/useStudioStore';
import type { AudioAsset, CameraMotion, CharacterId, SceneSetting, SubtitleConfig } from '../types/project';
import { LocalAIManager, useLocalAIStatus } from './LocalAIManager';
import { SceneSvg } from './SceneSvg';

const EXPORT_SERVICE_URL = 'http://127.0.0.1:8787';
const defaultPrompt = 'Genera un video vertical de 15 segundos sobre participación ciudadana con Poli en la universidad.';
const defaultScript = 'Poli explica que participar también es informarse, hacer preguntas y cuidar las decisiones que compartimos como ciudadanía.';
const motionValues: Record<AIVideoMotionIntensity, number> = { soft: .35, balanced: .65, dynamic: 1 };
const formatLabels: Record<AIVideoFormat, string> = { vertical: 'Vertical · 9:16', horizontal: 'Horizontal · 16:9', square: 'Cuadrado · 1:1' };

export function AIVideoStudio() {
  const { projects, currentProjectId, importProject, setView, showNotice, updateProject } = useStudioStore();
  const baseProject = projects.find((item) => item.id === currentProjectId) ?? projects[0];
  const localAI = useLocalAIStatus();
  const localVoices = baseProject?.voiceProfiles.filter((profile) => profile.provider === 'local-kokoro' && profile.language.toLocaleLowerCase().startsWith('es')) ?? [];
  const voiceOptions = Array.from(new Map(localVoices.map((profile) => [profile.voiceId, profile])).values());
  const activeAudioAsset = baseProject?.audioAssets.find((asset) => asset.provider === 'local-kokoro');
  const activeVoiceProfile = activeAudioAsset?.voiceProfileId ? baseProject?.voiceProfiles.find((profile) => profile.id === activeAudioAsset.voiceProfileId) : undefined;
  const [mode, setMode] = useState<'prompt' | 'manual'>('prompt');
  const [prompt, setPrompt] = useState(defaultPrompt);
  const [script, setScript] = useState(defaultScript);
  const [title, setTitle] = useState('Participación ciudadana');
  const [characterId, setCharacterId] = useState<CharacterId>('poli');
  const [setting, setSetting] = useState<SceneSetting>('university');
  const [format, setFormat] = useState<AIVideoFormat>('vertical');
  const [duration, setDuration] = useState(15);
  const [voiceProfileId, setVoiceProfileId] = useState(localVoices[0]?.id ?? '');
  const [voiceSpeed, setVoiceSpeed] = useState(recommendedSpanishVoiceSpeed(localVoices[0]?.voiceId ?? 'em_alex'));
  const [motionIntensity, setMotionIntensity] = useState<AIVideoMotionIntensity>('balanced');
  const [autoTransitions, setAutoTransitions] = useState(true);
  const [cameraMotion, setCameraMotion] = useState<CameraMotion | 'auto'>('auto');
  const [gesture, setGesture] = useState<AIVideoGesture>('auto');
  const [subtitleStyle, setSubtitleStyle] = useState<SubtitleConfig['style']>('dark-box');
  const [subtitlePosition, setSubtitlePosition] = useState<SubtitleConfig['position']>('bottom');
  const [previewTime, setPreviewTime] = useState(0);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isPreviewing, setIsPreviewing] = useState(false);
  const [previewAudioUrl, setPreviewAudioUrl] = useState<string | null>(null);
  const [isRendering, setIsRendering] = useState(false);
  const [renderResult, setRenderResult] = useState<{ downloadUrl: string; fileName: string; sizeBytes?: number } | null>(null);
  const [subtitleAlignmentMode, setSubtitleAlignmentMode] = useState<'phrase-duration' | 'weighted-fallback' | 'pending'>('pending');

  const parsedPrompt = useMemo(() => parseAIVideoPrompt(prompt, { characterId, setting, format, duration }), [characterId, duration, format, prompt, setting]);
  const effective = mode === 'prompt' ? parsedPrompt : { title, script, characterId, setting, format, duration };
  const directionProfile = getAIVideoDirectionProfile(effective.script);
  const directionOptions = useMemo(() => ({ motionIntensity, autoTransitions, cameraMotion, gesture, subtitleStyle, subtitlePosition }), [autoTransitions, cameraMotion, gesture, motionIntensity, subtitlePosition, subtitleStyle]);
  const previewProject = useMemo(() => {
    if (!baseProject) return null;
    if (isDirectedAIVideoProject(baseProject)) return baseProject;
    return buildAIVideoProject({ baseProject, ...effective, ...directionOptions, audioAsset: activeAudioAsset, voiceProfile: activeVoiceProfile, voiceSpeed: activeAudioAsset ? (baseProject.audioTracks.find((track) => track.assetId === activeAudioAsset.id)?.speed ?? voiceSpeed) : voiceSpeed });
  }, [activeAudioAsset, activeVoiceProfile, baseProject, directionOptions, effective, voiceSpeed]);
  const previewLocation = previewProject ? getAIVideoSceneAtTime(previewProject, previewTime) : null;

  useEffect(() => () => { if (previewAudioUrl) URL.revokeObjectURL(previewAudioUrl); }, [previewAudioUrl]);
  useEffect(() => { setPreviewTime((current) => Math.min(current, Math.max(0, previewProject?.duration ?? 0))); }, [previewProject?.duration]);

  if (!baseProject || !previewProject || !previewLocation) return null;

  const applyPrompt = () => {
    const plan = parseAIVideoPrompt(prompt, { characterId, setting, format, duration });
    setTitle(plan.title); setScript(plan.script); setCharacterId(plan.characterId); setSetting(plan.setting); setFormat(plan.format); setDuration(plan.duration);
    showNotice('Prompt local interpretado. Revisa el guion antes de generar.');
  };

  const selectedProfile = voiceOptions.find((profile) => profile.id === voiceProfileId) ?? voiceOptions[0];

  const synthesizeVoice = async (profile: NonNullable<typeof selectedProfile>, sourceText: string) => {
    const ttsText = prepareSpanishNarration(sourceText, profile.pronunciation);
    const job = await generateLocalVoice({ text: ttsText, provider: 'local-kokoro', voice: profile.voiceId, speed: voiceSpeed, pronunciation: profile.pronunciation });
    const completed = await waitForLocalAIJob(job.id);
    const response = await fetch(localAIAudioUrl(completed.id));
    if (!response.ok) throw new Error('No se pudo descargar el WAV generado por el motor local.');
    const blob = await response.blob();
    const inspection = await inspectAudioBlob(blob);
    if (completed.silent || inspection.silent || inspection.peak <= .001) throw new Error('La voz generada no contiene una señal audible.');
    return { blob, completed, inspection };
  };

  const measurePhraseDurations = async (profile: NonNullable<typeof selectedProfile>, sourceText: string) => {
    const chunks = splitNarrationIntoChunks(sourceText, 9, isHistoricalEpisode(sourceText));
    const durations: number[] = [];
    for (const chunk of chunks) {
      const ttsText = prepareSpanishNarration(chunk, profile.pronunciation, { ensureTerminalSentence: false });
      const job = await generateLocalVoice({ text: ttsText, provider: 'local-kokoro', voice: profile.voiceId, speed: voiceSpeed, pronunciation: profile.pronunciation });
      const completed = await waitForLocalAIJob(job.id);
      if (completed.silent || !completed.duration || completed.duration <= 0) throw new Error('Una prueba de frase no produjo una duración de audio válida.');
      durations.push(completed.duration);
    }
    return durations;
  };

  const previewVoice = async () => {
    if (!selectedProfile) { showNotice('No hay una voz Kokoro local en español disponible.'); return; }
    if (localAI.status.connection !== 'online') { showNotice('El Local AI Engine debe estar conectado en 127.0.0.1:8765.'); return; }
    setIsPreviewing(true);
    try {
      const result = await synthesizeVoice(selectedProfile, effective.script);
      setPreviewAudioUrl(URL.createObjectURL(result.blob));
      showNotice(`Preescucha lista: ${selectedProfile.voiceId}, ${result.inspection.duration?.toFixed(2) ?? '?'} s.`);
    } catch (error) {
      showNotice(error instanceof Error ? error.message : 'No se pudo generar la preescucha.');
    } finally {
      setIsPreviewing(false);
    }
  };

  const generateVideo = async () => {
    const profile = selectedProfile;
    const generation = effective;
    const { title, script, characterId, setting, format, duration } = generation;
    if (!profile) { showNotice('No hay una voz Kokoro local en español disponible.'); return; }
    if (localAI.status.connection !== 'online') { showNotice('El Local AI Engine debe estar conectado en 127.0.0.1:8765.'); return; }
    if (!generation.script.trim()) { showNotice('Escribe un guion antes de generar.'); return; }
    setIsGenerating(true); setRenderResult(null);
    try {
      const result = await synthesizeVoice(profile, generation.script);
      let subtitlePhraseDurations: number[] | undefined;
      try {
        subtitlePhraseDurations = await measurePhraseDurations(profile, generation.script);
        setSubtitleAlignmentMode('phrase-duration');
      } catch {
        setSubtitleAlignmentMode('weighted-fallback');
        showNotice('No se pudieron medir todas las frases; se usará ponderación determinista por palabras y puntuación.');
      }
      const audioAsset: AudioAsset = { id: `ai-voice-${result.completed.id}`, name: `${title} · voz Kokoro`, kind: 'voice', mimeType: 'audio/wav', dataUrl: await fileToDataUrl(result.blob), duration: result.inspection.duration ?? result.completed.duration, sizeBytes: result.blob.size, createdAt: new Date().toISOString(), source: 'generated', waveform: result.inspection.waveform, sampleRate: result.inspection.sampleRate ?? result.completed.sampleRate, peak: result.inspection.peak ?? result.completed.peak, silent: false, text: script, provider: 'local-kokoro', jobId: result.completed.id, voiceId: profile.voiceId, voiceOrigin: 'profile', voiceProfileId: profile.id, characterId };
      const generatedProject = buildAIVideoProject({ baseProject, title, script, characterId, setting, format, duration, audioAsset, voiceProfile: profile, voiceSpeed, subtitlePhraseDurations, ...directionOptions });
      importProject(generatedProject); setView('ai-video'); setPreviewTime(0);
      showNotice(`Video V3.1 generado con ${generatedProject.scenes.length} escenas, ${generatedProject.subtitles.length} subtítulos por frase y audio WAV real (${(audioAsset.duration ?? 0).toFixed(2)} s).`);
    } catch (error) {
      showNotice(error instanceof Error ? error.message : 'La generación local terminó con error.');
    } finally {
      setIsGenerating(false);
    }
  };

  const applyDirectionSettings = () => {
    const current = useStudioStore.getState().projects.find((item) => item.id === useStudioStore.getState().currentProjectId);
    if (!current) return;
    const intensity = motionValues[motionIntensity];
    updateProject({
      exportConfig: { ...current.exportConfig, subtitleConfig: { ...(current.exportConfig.subtitleConfig ?? { showInPreview: true, burnIn: true, exportSidecar: true, maxLines: 2, fontSize: 3.8, position: 'bottom' as const, style: 'dark-box' as const }), maxLines: 2, style: subtitleStyle, position: subtitlePosition } },
      scenes: current.scenes.map((scene) => ({
        ...scene,
        transition: autoTransitions ? scene.transition : 'cut',
        cameraConfig: { ...(scene.cameraConfig ?? { zoom: 1, x: 0, y: 0, motion: 'none' as const, intensity: 0 }), ...(cameraMotion !== 'auto' ? { motion: cameraMotion } : {}), intensity },
        elements: scene.elements.map((element) => element.kind === 'character' ? { ...element, ...(gesture !== 'auto' ? { motion: gesture } : {}), motionConfig: { ...(element.motionConfig ?? {}), intensity } } : element),
      })),
    });
    showNotice('Dirección visual y subtítulos aplicados al proyecto editable.');
  };

  const exportMP4 = async () => {
    const current = useStudioStore.getState().projects.find((item) => item.id === useStudioStore.getState().currentProjectId);
    if (!current?.audioAssets.length) { showNotice('Genera primero una voz real para exportar un video con audio.'); return; }
    setIsRendering(true);
    try {
      const hydrated = await hydrateProjectMedia(current);
      const response = await fetch(`${EXPORT_SERVICE_URL}/render`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ project: hydrated }) });
      const body = await response.json().catch(() => ({})) as { downloadUrl?: string; fileName?: string; sizeBytes?: number; error?: string };
      if (!response.ok || !body.downloadUrl || !body.fileName) throw new Error(body.error ?? 'El exportador Remotion local no respondió correctamente.');
      setRenderResult({ downloadUrl: body.downloadUrl, fileName: body.fileName, sizeBytes: body.sizeBytes });
      updateProject({ production: { ...(current.production ?? { status: 'in-production' }), lastRender: { renderedAt: new Date().toISOString(), variant: 'full', fileName: body.fileName, duration: current.duration, verified: true } } });
      showNotice('MP4 generado por Remotion y listo para descargar.');
    } catch (error) {
      showNotice(error instanceof Error ? error.message : 'No se pudo exportar el MP4. Comprueba npm.cmd run studio.');
    } finally {
      setIsRendering(false);
    }
  };

  const downloadMP4 = () => {
    if (!renderResult) return;
    const link = document.createElement('a'); link.href = renderResult.downloadUrl; link.download = renderResult.fileName; link.target = '_blank'; link.rel = 'noopener'; link.click();
  };

  return <div className="ai-video-page" data-direction-profile={directionProfile}>
    <div className="page-header"><div><div className="eyebrow">MVP V3 · dirección audiovisual local editable</div><h1>AI Video Studio<span className="accent-dot">.</span></h1><p className="page-description">Guion → voz local → subtítulos sincronizados → dirección visual → preview → MP4 Remotion. La IA facilita el trabajo; el proyecto sigue siendo editable.</p></div><LocalAIManager {...localAI} /></div>
    <div className="ai-video-layout">
      <section className="director-card ai-video-controls">
        <div className="director-card-header"><div><h2>Crear video</h2><p>La voz V2 se conserva. V3.1 alinea subtítulos por frases con la misma voz, además de mantener gestos, gráficos, cámara y transiciones deterministas.</p></div><Sparkles size={18} color="#eab308" /></div>
        <div className="director-card-body">
          <div className="ai-video-mode-tabs" role="tablist" aria-label="Modo de creación"><button className={mode === 'prompt' ? 'active' : ''} onClick={() => setMode('prompt')} role="tab" aria-selected={mode === 'prompt'}><WandSparkles size={13} /> Prompt local</button><button className={mode === 'manual' ? 'active' : ''} onClick={() => setMode('manual')} role="tab" aria-selected={mode === 'manual'}><LibraryBig size={13} /> Modo manual</button></div>
          {mode === 'prompt' ? <div className="ai-video-field"><label htmlFor="ai-video-prompt">Prompt de video</label><textarea id="ai-video-prompt" aria-label="Prompt de video" className="script-editor ai-video-prompt" value={prompt} onChange={(event) => setPrompt(event.target.value)} /><button className="btn btn-secondary" onClick={applyPrompt}><WandSparkles size={13} /> Aplicar prompt al plan</button></div> : <div className="ai-video-manual-note"><Save size={14} /> Configura los campos y el guion; ambos modos terminan en el mismo proyecto editable.</div>}
          <label className="ai-video-wide-field">Guion en español<textarea aria-label="Guion del video" className="script-editor" value={script} onChange={(event) => setScript(event.target.value)} /></label>
          <div className="ai-video-form-grid"><label>Título<input className="text-input" value={title} onChange={(event) => setTitle(event.target.value)} /></label><label>Duración (s)<input className="text-input" type="number" min="3" max="180" value={duration} onChange={(event) => setDuration(Math.max(3, Math.min(180, Number(event.target.value) || 15)))} /></label><label>Formato<select aria-label="Formato del video" className="recording-select" value={format} onChange={(event) => setFormat(event.target.value as AIVideoFormat)}>{Object.entries(formatLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label><label>Escenario<select aria-label="Escenario del video" className="recording-select" value={setting} onChange={(event) => setSetting(event.target.value as SceneSetting)}>{sceneSettings.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label><label>Personaje<select aria-label="Personaje del video" className="recording-select" value={characterId} onChange={(event) => setCharacterId(event.target.value as CharacterId)}>{baseProject.characters.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label><label>Voz local en español<select aria-label="Voz local del video" className="recording-select" value={voiceProfileId} onChange={(event) => { const next = voiceOptions.find((item) => item.id === event.target.value); setVoiceProfileId(event.target.value); setVoiceSpeed(recommendedSpanishVoiceSpeed(next?.voiceId ?? 'em_alex')); }}>{voiceOptions.map((item) => <option key={item.id} value={item.id}>{item.name} · {item.voiceId}</option>)}</select></label></div>
          <div className="ai-video-voice-tools"><label>Ritmo conversacional <input aria-label="Ritmo de voz" type="range" min="0.85" max="1.15" step="0.01" value={voiceSpeed} onChange={(event) => setVoiceSpeed(Number(event.target.value))} /><output>{voiceSpeed.toFixed(2)}×</output></label><button className="btn btn-secondary" disabled={isPreviewing || isGenerating || localAI.status.connection !== 'online'} onClick={() => void previewVoice()}><Headphones size={13} /> {isPreviewing ? 'Generando preescucha…' : 'Preescuchar voz'}</button>{previewAudioUrl && <audio className="ai-video-audio-preview" controls src={previewAudioUrl} aria-label="Preescucha de voz local" />}</div>
          <div className="ai-video-direction-tools"><label>Intensidad de movimiento<select aria-label="Intensidad de movimiento" className="recording-select" value={motionIntensity} onChange={(event) => setMotionIntensity(event.target.value as AIVideoMotionIntensity)}><option value="soft">Suave</option><option value="balanced">Equilibrada</option><option value="dynamic">Dinámica</option></select></label><label>Gestos de Poli<select aria-label="Gestos de Poli" className="recording-select" value={gesture} onChange={(event) => setGesture(event.target.value as AIVideoGesture)}><option value="auto">Automáticos por guion</option><option value="talk">Explicar</option><option value="present">Presentar</option><option value="point">Señalar</option><option value="wave">Saludar</option><option value="nod">Asentir</option><option value="goodbye">Cierre</option></select></label><label>Movimiento de cámara<select aria-label="Movimiento de cámara" className="recording-select" value={cameraMotion} onChange={(event) => setCameraMotion(event.target.value as CameraMotion | 'auto')}><option value="auto">Automático por guion</option><option value="none">Fijo</option><option value="push">Acercamiento</option><option value="pull">Alejamiento</option><option value="pan-left">Paneo izquierda</option><option value="pan-right">Paneo derecha</option><option value="follow">Seguimiento</option></select></label><label>Estilo de subtítulos<select aria-label="Estilo de subtítulos" className="recording-select" value={subtitleStyle} onChange={(event) => setSubtitleStyle(event.target.value as SubtitleConfig['style'])}><option value="dark-box">Caja oscura</option><option value="clean">Limpio</option><option value="highlight">Resaltado</option></select></label><label>Posición de subtítulos<select aria-label="Posición de subtítulos" className="recording-select" value={subtitlePosition} onChange={(event) => setSubtitlePosition(event.target.value as SubtitleConfig['position'])}><option value="top">Arriba</option><option value="center">Centro</option><option value="bottom">Abajo</option></select></label><label className="check-row ai-video-transition-toggle"><input aria-label="Transiciones automáticas" type="checkbox" checked={autoTransitions} onChange={(event) => setAutoTransitions(event.target.checked)} /> Transiciones automáticas</label><button className="btn btn-secondary" onClick={applyDirectionSettings}>Aplicar dirección al proyecto</button></div>
          <div className="ai-video-plan-strip"><span><strong>{effective.title}</strong><small>Plan actual</small></span><span><strong>{effective.duration}s</strong><small>Duración objetivo</small></span><span><strong>{effective.format === 'vertical' ? '1080×1920' : effective.format === 'horizontal' ? '1920×1080' : '1080×1080'}</strong><small>Resolución</small></span><span><strong>{voiceOptions.length}</strong><small>Voces Kokoro únicas</small></span></div>
          <div className="ai-video-actions"><button className="btn btn-primary" disabled={isGenerating || localAI.status.connection !== 'online'} onClick={() => void generateVideo()}><Play size={13} /> {isGenerating ? 'Midiendo voz y subtítulos…' : 'Generar video V3.1 editable'}</button><button className="btn btn-secondary" disabled={isRendering || !baseProject.audioAssets.length} onClick={() => void exportMP4()}><Film size={13} /> {isRendering ? 'Renderizando MP4…' : 'Exportar MP4 con Remotion'}</button>{renderResult && <button className="btn btn-secondary" onClick={downloadMP4}><Download size={13} /> Descargar MP4</button>}</div>
          <div className="ai-video-honest-note"><Mic2 size={14} /><span>Voz V2 preservada: Kokoro-82M ONNX local, runtime kokoro-onnx 0.6.1. No se solicitan permisos de cámara, micrófono o pantalla. V3.1 mide la duración de cada frase con la misma voz cuando el motor responde; no se resalta una palabra sin timestamps fonéticos fiables.</span></div>
        </div>
      </section>
      <section className="director-card ai-video-preview-card"><div className="director-card-header"><div><h2>Preview dirigido</h2><p>{previewProject.resolution.width}×{previewProject.resolution.height} · {previewProject.fps} FPS · escena {previewLocation.index + 1}/{previewProject.scenes.length}</p></div><MonitorPlay size={18} color="#10b981" /></div><div className="ai-video-preview"><SceneSvg scene={previewLocation.scene} compositionResolution={previewProject.resolution} characters={previewProject.characters} objects={previewProject.objects} assets={previewProject.assets} mediaAssets={previewProject.mediaAssets} audioAssets={previewProject.audioAssets} audioTracks={previewProject.audioTracks} time={previewLocation.localTime} globalTime={previewTime} showSubtitles subtitleConfig={previewProject.exportConfig.subtitleConfig} /></div><div className="ai-video-preview-footer"><span><span className="status-dot" /> {previewTime.toFixed(2)} s / {previewProject.duration.toFixed(2)} s</span><button className="btn btn-quiet" onClick={() => setView('editor')}>Abrir Hybrid Editor</button></div><div className="ai-video-preview-scrubber"><label htmlFor="ai-video-preview-time">Tiempo de preview</label><input id="ai-video-preview-time" aria-label="Tiempo de preview" type="range" min="0" max={previewProject.duration} step="0.01" value={Math.min(previewTime, previewProject.duration)} onChange={(event) => setPreviewTime(Number(event.target.value))} /></div></section>
    </div>
    <section className="director-card ai-video-status-card"><div className="director-card-header"><div><h2>Resultado y trazabilidad</h2><p>Los archivos se mantienen en almacenamiento local; la publicación sigue siendo una decisión humana.</p></div><Download size={17} color="#eab308" /></div><div className="director-card-body ai-video-status-grid"><div><strong>Proyecto</strong><span>{baseProject.name}</span></div><div><strong>Voz</strong><span>{baseProject.audioAssets.length ? `${baseProject.audioAssets.length} asset(s) WAV` : 'Aún no generado'}</span></div><div><strong>Subtítulos</strong><span>{subtitleAlignmentMode === 'phrase-duration' ? 'Frases medidas con Kokoro' : subtitleAlignmentMode === 'weighted-fallback' ? 'Ponderación determinista' : 'Pendiente de generación'}</span></div><div><strong>Exportación</strong><span>{renderResult ? `${renderResult.fileName}${renderResult.sizeBytes ? ` · ${(renderResult.sizeBytes / 1024 / 1024).toFixed(1)} MB` : ''}` : 'Pendiente de Remotion'}</span></div><div><strong>Dirección</strong><span>{previewProject.scenes.length} escenas · {previewProject.subtitles.length} fragmentos · {autoTransitions ? 'transiciones automáticas' : 'cortes'}</span></div></div></section>
  </div>;
}
