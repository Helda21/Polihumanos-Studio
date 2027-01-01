import { useRef, useState } from 'react';
import { Bot, CheckCircle2, FileJson, Info, Layers3, Mic2, Play, Upload, WandSparkles } from 'lucide-react';
import { inspectAudioBlob } from '../lib/audio';
import { runSequentialBatch, type BatchItem } from '../lib/batch';
import { fileToDataUrl } from '../lib/browserFiles';
import { makeId } from '../lib/id';
import { generateLocalVoice, localAIAudioUrl, waitForLocalAIJob } from '../lib/localAi';
import { getProjectValidationMessage, parseProject } from '../lib/projectSchema';
import { parseStructuredScript, type ScriptSegment, type StructuredScript } from '../lib/scriptAudio';
import { prepareSpanishNarration } from '../lib/ttsNaturalness';
import { useStudioStore } from '../store/useStudioStore';
import type { AudioAsset, AudioTrack, CharacterId, Scene, TimelineElement } from '../types/project';
import { LocalAIManager, useLocalAIStatus } from './LocalAIManager';

const exampleScript = `ESCENA 1: La espera
Lugar: oficina pública
CIUDADANO: Buenos días. Vengo a solicitar información sobre mi trámite.
FUNCIONARIO: Debe esperar indefinidamente; aquí siempre ha sido así.

ESCENA 2: La pregunta
Lugar: oficina pública
POLI: Preguntar no es ser problemático. Es ejercer un derecho.
NARRADOR: El artículo 23 protege el derecho de petición.

ESCENA 3: La idea clave
Lugar: universidad
CIUDADANO: Conocer la Constitución nos ayuda a participar mejor.`;

interface QueuePayload { sceneIndex: number; line: ScriptSegment; }
interface GeneratedLine { sceneIndex: number; line: ScriptSegment; asset: AudioAsset; duration: number; characterId?: CharacterId; instanceId?: string; }

const characterForSpeaker = (speaker: string): CharacterId | undefined => {
  const normalized = speaker.toLocaleLowerCase('es');
  if (normalized.includes('poli')) return 'poli';
  if (normalized.includes('ciudad')) return 'citizen';
  if (normalized.includes('funcion') || normalized.includes('polit')) return 'politician';
  if (normalized.includes('estudiante')) return 'student';
  if (normalized.includes('empres')) return 'entrepreneur';
  if (normalized.includes('filos')) return 'philosopher';
  return undefined;
};

const lineDuration = (line: string) => Math.max(2.2, Math.min(12, line.split(/\s+/).filter(Boolean).length / 2.4 + 1));

function sceneFromStructured(scene: StructuredScript['scenes'][number], projectCharacters: Scene['elements'] extends never[] ? never : Array<{ id: CharacterId; name: string }>): Scene {
  const duration = Math.max(6, scene.lines.reduce((sum, line) => sum + lineDuration(line.text) + .25, .5) + .8);
  const knownCharacters = [...new Set(scene.lines.map((line) => characterForSpeaker(line.speaker)).filter((id): id is CharacterId => Boolean(id)))];
  const characterElements: TimelineElement[] = knownCharacters.filter((id) => projectCharacters.some((character) => character.id === id)).map((id, index) => ({ id: makeId('element'), instanceId: makeId('instance'), kind: 'character', assetId: id, name: projectCharacters.find((character) => character.id === id)?.name ?? id, x: knownCharacters.length > 1 ? (index === 0 ? 28 : 70) : 50, y: 125, scale: 1, rotation: 0, opacity: 1, layer: index + 1, start: 0, end: duration, expression: id === 'poli' ? 'happy' : 'neutral', motion: 'talk' }));
  const textElements: TimelineElement[] = scene.lines.map((line, index) => ({ id: makeId('element'), kind: 'text', name: `${line.speaker} · diálogo`, x: 50, y: 20 + (index % 3) * 8, scale: 1, rotation: 0, opacity: 1, layer: 20 + index, start: .4, end: duration - .3, text: `${line.speaker}: ${line.text}`.slice(0, 180), color: '#f8fafc', fontSize: 3.8, align: 'center', contentType: 'dialogue' }));
  return { id: scene.id, number: scene.number, title: scene.title, setting: scene.setting, duration, camera: knownCharacters.length > 1 ? 'wide' : 'medium', transition: scene.number === 1 ? 'fade' : 'cut', narration: scene.lines.map((line) => line.text).join(' '), elements: [...characterElements, ...textElements], subtitles: [] };
}

export function DirectorView() {
  const { projects, currentProjectId, updateProject, setView, showNotice, importProject } = useStudioStore();
  const project = projects.find((item) => item.id === currentProjectId);
  const [script, setScript] = useState(exampleScript);
  const [parsed, setParsed] = useState<StructuredScript>(() => parseStructuredScript(exampleScript));
  const [plan, setPlan] = useState<Scene[]>(() => parseStructuredScript(exampleScript).scenes.map((scene) => sceneFromStructured(scene, [])));
  const [queueItems, setQueueItems] = useState<BatchItem<QueuePayload>[]>([]);
  const [isGenerating, setIsGenerating] = useState(false);
  const abortRef = useRef<AbortController | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const localAI = useLocalAIStatus();
  if (!project) return null;

  const structureScript = () => {
    const nextParsed = parseStructuredScript(script);
    const nextPlan = nextParsed.scenes.map((scene) => sceneFromStructured(scene, project.characters));
    setParsed(nextParsed); setPlan(nextPlan); setQueueItems([]);
    showNotice(`${nextParsed.scenes.length} escenas estructuradas con parser determinista local.`);
  };

  const createProjectFromPlan = () => {
    if (!plan.length) return;
    updateProject({ scenes: plan, duration: plan.reduce((sum, scene) => sum + scene.duration, 0), subtitles: plan.flatMap((scene) => scene.subtitles), scriptSource: script, production: { ...(project.production ?? { status: 'idea' }), status: 'scripted' } });
    setView('editor'); showNotice('Estructura aplicada al proyecto actual.');
  };

  const resolveProfile = (speaker: string) => {
    const characterId = characterForSpeaker(speaker);
    return project.voiceProfiles.find((profile) => profile.characterId === characterId && profile.provider === 'local-kokoro') ?? project.voiceProfiles.find((profile) => profile.id.includes('narrator') && profile.provider === 'local-kokoro') ?? project.voiceProfiles.find((profile) => profile.provider === 'local-kokoro');
  };

  const generateProduction = async () => {
    if (localAI.status.connection !== 'online') { showNotice('El Local AI Engine debe estar conectado para iniciar la cola real.'); return; }
    const inputs = parsed.scenes.flatMap((scene, sceneIndex) => scene.lines.map((line) => ({ id: line.id, label: `${String(scene.number).padStart(2, '0')} · ${line.speaker}`, payload: { sceneIndex, line } })));
    if (!inputs.length) { showNotice('Estructura el guion antes de generar.'); return; }
    const controller = new AbortController(); abortRef.current = controller; setIsGenerating(true); setQueueItems(inputs.map((item) => ({ ...item, state: 'pending', progress: 0, attempt: 0 })));
    try {
      const result = await runSequentialBatch(inputs, async (item, report) => {
        const profile = resolveProfile(item.payload.line.speaker);
        if (!profile) throw new Error(`No hay una voz local para ${item.payload.line.speaker}.`);
        const job = await generateLocalVoice({ text: prepareSpanishNarration(item.payload.line.text, profile.pronunciation), provider: profile.provider as 'local-kokoro' | 'local-piper', voice: profile.voiceId, speed: profile.speed, pronunciation: profile.pronunciation });
        const completed = await waitForLocalAIJob(job.id, (update) => report(update.progress), controller.signal);
        const response = await fetch(localAIAudioUrl(completed.id));
        if (!response.ok) throw new Error(`No se pudo descargar el WAV de ${item.payload.line.speaker}.`);
        const blob = await response.blob(); const inspection = await inspectAudioBlob(blob);
        if (completed.silent || inspection.silent) throw new Error(`La voz ${item.payload.line.speaker} generó audio silencioso.`);
        const asset: AudioAsset = { id: makeId('generated-audio'), name: `${item.payload.line.speaker} · ${new Date().toLocaleTimeString()}`, kind: 'voice', mimeType: 'audio/wav', dataUrl: await fileToDataUrl(blob), duration: inspection.duration ?? completed.duration, sizeBytes: blob.size, createdAt: new Date().toISOString(), source: 'generated', waveform: inspection.waveform, sampleRate: inspection.sampleRate ?? completed.sampleRate, peak: inspection.peak ?? completed.peak, silent: false, text: item.payload.line.text, provider: profile.provider, jobId: completed.id, voiceId: profile.voiceId, voiceOrigin: 'profile', voiceProfileId: profile.id, characterId: profile.characterId };
        const instanceId = plan[item.payload.sceneIndex]?.elements.find((element) => element.assetId === profile.characterId)?.instanceId;
        return { sceneIndex: item.payload.sceneIndex, line: item.payload.line, asset, duration: asset.duration ?? lineDuration(item.payload.line.text), characterId: profile.characterId, instanceId } satisfies GeneratedLine;
      }, setQueueItems, { retries: 1, signal: controller.signal });
      if (!result.results.length) { showNotice('La cola no produjo audio. Revisa los errores de cada línea.'); return; }
      const generated = result.results.map((entry) => entry.value);
      const nextScenes: Scene[] = plan.map((scene, sceneIndex) => {
        const sceneLines = generated.filter((item) => item.sceneIndex === sceneIndex);
        let cursor = .5;
        const subtitles = sceneLines.map((item) => { const start = cursor; cursor += item.duration + .25; return { id: makeId('sub'), start, end: Math.min(cursor, Math.max(start + .2, scene.duration - .1)), text: item.line.text }; });
        const duration = Math.max(scene.duration, cursor + .5);
        return { ...scene, duration, narration: sceneLines.map((item) => item.line.text).join(' '), subtitles, elements: scene.elements.map((element) => ({ ...element, end: Math.min(duration, element.end) })) };
      });
      let offset = 0; const newTracks: AudioTrack[] = [];
      nextScenes.forEach((scene, sceneIndex) => { let cursor = .5; generated.filter((item) => item.sceneIndex === sceneIndex).forEach((item) => { const start = offset + cursor; const end = start + item.duration; newTracks.push({ id: makeId('audio'), name: item.asset.name, type: 'voice', assetId: item.asset.id, source: item.asset.dataUrl, sourceKind: 'generated', volume: 1, start, end, speed: 1, fadeIn: .08, fadeOut: .12, waveform: item.asset.waveform, characterId: item.characterId, instanceId: item.instanceId }); cursor += item.duration + .25; }); offset += scene.duration; });
      const assets = generated.map((item) => item.asset);
      updateProject({ scenes: nextScenes, duration: offset, subtitles: nextScenes.flatMap((scene) => scene.subtitles), audioAssets: [...project.audioAssets, ...assets], audioTracks: [...project.audioTracks, ...newTracks], scriptSource: script, production: { ...(project.production ?? { status: 'scripted' }), status: 'in-production' } });
      showNotice(`${assets.length} WAV reales generados en cola secuencial y añadidos al timeline.`);
    } catch (error) {
      if (!(error instanceof Error && error.message.includes('cancel'))) showNotice(error instanceof Error ? error.message : 'La cola local terminó con error.');
    } finally { setIsGenerating(false); abortRef.current = null; }
  };

  const cancelGeneration = () => { abortRef.current?.abort(); showNotice('Cancelación solicitada; la cola conservará los estados completados.'); };
  const importProjectJson = (event: React.ChangeEvent<HTMLInputElement>) => { const file = event.target.files?.[0]; if (!file) return; void file.text().then((content) => { try { importProject(parseProject(JSON.parse(content))); showNotice('JSON externo validado e importado.'); } catch (error) { showNotice(getProjectValidationMessage(error)); } }); event.target.value = ''; };

  return <div className="director-page"><div className="page-header"><div><div className="eyebrow">Hitos C + E · producción local</div><h1>Director <span className="title-gradient">IA</span></h1><p className="page-description">Parser estructurado, asignación de voces y cola de generación secuencial. El parser es determinista y editable; no se presenta como un LLM.</p></div><div className="provider-chip active"><span className="status-dot" /> Parser local · {localAI.status.connection === 'online' ? 'motor conectado' : 'motor offline'}</div></div><div className="director-layout"><section className="director-card"><div className="director-card-header"><div><h2>Guion de entrada</h2><p>Usa ESCENA, Lugar, Personajes y líneas SPEAKER: texto.</p></div><Bot size={18} color="#10b981" /></div><div className="director-card-body"><textarea className="script-editor" value={script} onChange={(event) => setScript(event.target.value)} placeholder="ESCENA 1: Título\nLugar: oficina\nPOLI: Texto…" /><div className="director-footer"><span className="director-note"><Info size={13} /> No se envía información a ningún proveedor en este modo.</span><button className="btn btn-primary" onClick={structureScript}><WandSparkles size={13} /> Analizar estructura</button></div><div className="provider-strip"><span className="provider-chip active">Determinista local</span><span className="provider-chip">JSON externo validado</span><span className="provider-chip">LLM: no conectado</span></div></div></section><section className="director-card"><div className="director-card-header"><div><h2>Entrada estructurada</h2><p>Importa un JSON versionado o revisa el plan calculado.</p></div><FileJson size={17} color="#eab308" /></div><div className="director-card-body"><input ref={fileInput} type="file" hidden accept=".json,application/json" onChange={importProjectJson} /><button className="json-dropzone" onClick={() => fileInput.current?.click()}><Upload size={20} /><strong>Importar proyecto JSON</strong><p>Compatible con migraciones hasta v0.3.3.</p></button><div className="flow-list" style={{ marginTop: 16 }}><FlowItem number="01" icon={<Layers3 size={13} />} title="Escenas y participantes" copy={`${parsed.scenes.length} escenas · ${parsed.scenes.reduce((sum, scene) => sum + scene.lines.length, 0)} líneas detectadas.`} /><FlowItem number="02" icon={<Mic2 size={13} />} title="Voces compartidas" copy="Cada personaje se asigna a un perfil local existente; no se crean modelos falsos." /><FlowItem number="03" icon={<CheckCircle2 size={13} />} title="Revisión humana" copy="El resultado permanece editable y no publica nada automáticamente." /></div></div></section></div><section className="director-card director-output"><div className="director-card-header"><div><h2>Plan audiovisual · {plan.length} escenas</h2><p>Duración inicial estimada: {plan.reduce((sum, scene) => sum + scene.duration, 0).toFixed(1)}s · puedes editarlo antes de aplicar.</p></div><div className="button-row"><button className="btn btn-secondary" onClick={createProjectFromPlan}>Abrir en editor</button><button className="btn btn-primary" disabled={isGenerating || localAI.status.connection !== 'online'} onClick={() => void generateProduction()}><Play size={13} /> Generar voces reales</button>{isGenerating && <button className="btn btn-quiet" onClick={cancelGeneration}>Cancelar</button>}</div></div><div className="director-card-body">{plan.map((scene) => <div className="scene-result" key={scene.id}><span className="scene-result-tag">{String(scene.number).padStart(2, '0')}</span><span className="scene-result-copy"><strong>{scene.title}</strong><span>{scene.setting} · {scene.elements.filter((element) => element.kind === 'character').map((element) => element.name).join(', ') || 'sin personaje visual'} · {scene.narration}</span></span><span className="scene-duration">{scene.duration.toFixed(1)}s</span></div>)}</div></section>{queueItems.length > 0 && <section className="director-card director-output"><div className="director-card-header"><div><h2>Cola de generación</h2><p>Procesamiento secuencial · reintentos: 1 · estados conservados para revisión.</p></div><LocalAIManager {...localAI} /></div><div className="director-card-body queue-list">{queueItems.map((item) => <div className="queue-row" key={item.id}><span className={`queue-state ${item.state}`} /> <strong>{item.label}</strong><span>{item.state}</span><span>{item.progress}%</span>{item.attempt > 1 && <small>reintento {item.attempt}</small>}{item.error && <small className="danger-text">{item.error}</small>}</div>)}</div></section>}</div>;
}

function FlowItem({ number, icon, title, copy }: { number: string; icon: React.ReactNode; title: string; copy: string }) { return <div className="flow-item"><span className="flow-number">{number}</span><span style={{ color: '#10b981', marginTop: 3 }}>{icon}</span><div><strong>{title}</strong><p>{copy}</p></div></div>; }
