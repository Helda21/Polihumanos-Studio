import { useRef, useState } from 'react';
import { AlertTriangle, CheckCircle2, Info, LoaderCircle, Upload, WandSparkles, XCircle } from 'lucide-react';
import type { AIVideoFormat } from '../lib/aiVideoPlan';
import { createDirectorPlanningController, type DirectorPlanningMode, type DirectorPlanningResult, type DirectorPlanningState } from '../lib/aiDirectorPlanner';
import type { DirectorMultimediaManifest } from '../lib/aiDirectorAssetOrchestration';
import { DirectorMultimediaPanel } from './DirectorMultimediaPanel';
import { DirectorMaterializationPanel } from './DirectorMaterializationPanel';

interface DirectorPlanningPanelProps {
  structuredSource?: string;
  onStructuredSourceChange?: (source: string) => void;
}

const modeLabels: Record<DirectorPlanningMode, string> = {
  'structured-script': 'Guion estructurado',
  'ai-video-prompt': 'Prompt de AI Video',
  'external-proposal': 'Propuesta externa',
  'creative-brief': 'Brief creativo',
};

const stateLabels: Record<DirectorPlanningState, string> = {
  idle: 'Listo para planificar',
  editing: 'Editando entrada',
  validating: 'Validando',
  planning: 'Planificando',
  'awaiting-provider': 'Esperando proveedor',
  'awaiting-human-review': 'Esperando revisión humana',
  'validation-failed': 'Validación fallida',
  cancelled: 'Cancelado',
};

const modeDescriptions: Record<DirectorPlanningMode, string> = {
  'structured-script': 'Usa el guion estructurado de la tarjeta de entrada y el parser determinista existente.',
  'ai-video-prompt': 'Interpreta el formato de prompt que ya utiliza AI Video Studio, sin llamar a un LLM.',
  'external-proposal': 'Valida un JSON de DirectorPlanProposal sin importarlo ni modificar el proyecto.',
  'creative-brief': 'Conserva el brief y espera un proveedor generativo aprobado; no inventa escenas ni assets.',
};

const formatLabels: Record<AIVideoFormat, string> = {
  vertical: 'Vertical 9:16 · 1080×1920',
  horizontal: 'Horizontal 16:9 · 1920×1080',
  square: 'Cuadrado 1:1 · 1080×1080',
};

const shortText = (text: string, limit = 260) => text.length > limit ? `${text.slice(0, limit)}…` : text;
const defaultStructuredSource = 'ESCENA 1: Inicio\nLugar: oficina\nPOLI: Escribe aquí tu guion para revisarlo.';

export function DirectorPlanningPanel({ structuredSource: linkedStructuredSource, onStructuredSourceChange }: DirectorPlanningPanelProps) {
  const [mode, setMode] = useState<DirectorPlanningMode>('structured-script');
  const [source, setSource] = useState('Genera un video vertical de 15 segundos sobre participación ciudadana con Poli en una oficina.');
  const [structuredSource, setStructuredSource] = useState(linkedStructuredSource ?? defaultStructuredSource);
  const [title, setTitle] = useState('');
  const [topic, setTopic] = useState('');
  const [language, setLanguage] = useState('es-CO');
  const [format, setFormat] = useState<AIVideoFormat>('vertical');
  const [duration, setDuration] = useState(15);
  const [fps, setFps] = useState(30);
  const [narrativeFormat, setNarrativeFormat] = useState<'documentary' | 'explainer' | 'interview' | 'monologue' | 'presentation' | 'custom'>('explainer');
  const [visualDirection, setVisualDirection] = useState('');
  const [planningState, setPlanningState] = useState<DirectorPlanningState>('idle');
  const [result, setResult] = useState<DirectorPlanningResult | undefined>();
  const [multimediaManifest, setMultimediaManifest] = useState<DirectorMultimediaManifest | undefined>();
  const [isPlanning, setIsPlanning] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const controller = useRef(createDirectorPlanningController());

  const effectiveStructuredSource = linkedStructuredSource ?? structuredSource;
  const sourceText = mode === 'structured-script' ? effectiveStructuredSource : source;

  const selectMode = (nextMode: DirectorPlanningMode) => {
    controller.current.cancel();
    setMode(nextMode);
    setPlanningState('editing');
    setResult(undefined);
    setMultimediaManifest(undefined);
    setIsPlanning(false);
  };

  const updateSource = (nextSource: string) => {
    setSource(nextSource);
    setPlanningState('editing');
    setResult(undefined);
    setMultimediaManifest(undefined);
  };

  const updateStructuredSource = (nextSource: string) => {
    if (onStructuredSourceChange) onStructuredSourceChange(nextSource);
    else setStructuredSource(nextSource);
    setPlanningState('editing');
    setResult(undefined);
    setMultimediaManifest(undefined);
  };

  const plan = async () => {
    const request = {
      mode,
      sourceText,
      adapterOptions: {
        title: title.trim() || undefined,
        topic: topic.trim() || undefined,
        language,
        format,
        targetDurationSeconds: duration,
        fps,
        narrativeFormat,
        visualDirection: visualDirection.trim() || undefined,
      },
      promptDefaults: { characterId: 'poli' as const, setting: 'office' as const, format, duration },
      providers: [],
    };
    setPlanningState('planning');
    setIsPlanning(true);
    setResult(undefined);
    setMultimediaManifest(undefined);
    const nextResult = await controller.current.plan(request);
    setIsPlanning(false);
    if (nextResult.state === 'cancelled') {
      setPlanningState('cancelled');
      return;
    }
    setPlanningState(nextResult.state);
    setResult(nextResult);
  };

  const cancel = () => {
    controller.current.cancel();
    setIsPlanning(false);
    setPlanningState('cancelled');
    setResult(undefined);
    setMultimediaManifest(undefined);
  };

  const revise = () => {
    setResult(undefined);
    setPlanningState('editing');
    setMultimediaManifest(undefined);
  };

  const importProposal = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    void file.text().then((content) => {
      setSource(content);
      setMode('external-proposal');
      setPlanningState('editing');
      setResult(undefined);
      setMultimediaManifest(undefined);
    });
    event.target.value = '';
  };

  const validationIssues = result ? [...result.validation.errors, ...result.validation.warnings] : [];
  const proposal = result?.proposal;

  return <section className="director-card director-planning-panel" data-testid="director-planning-panel">
    <div className="director-card-header">
      <div>
        <span className="eyebrow">D6B.2 · planificación revisable</span>
        <h2>Planificador del Director IA</h2>
        <p>Convierte entradas compatibles en una propuesta audiovisual validada, sin aplicarla al proyecto.</p>
      </div>
      <WandSparkles size={18} color="#10b981" />
    </div>
    <div className="director-card-body">
      <div className="director-planning-modes" role="tablist" aria-label="Modo de entrada del Director IA" data-testid="director-planning-mode">
        {(Object.keys(modeLabels) as DirectorPlanningMode[]).map((item) => <button key={item} type="button" role="tab" aria-selected={mode === item} className={`director-planning-mode ${mode === item ? 'active' : ''}`} data-testid={`planning-mode-${item}`} onClick={() => selectMode(item)}>{modeLabels[item]}</button>)}
      </div>
      <p className="director-planning-description"><Info size={13} /> {modeDescriptions[mode]}</p>

      {mode === 'structured-script' && (linkedStructuredSource === undefined ? <label className="director-planning-source-field"><span>Guion original</span><textarea className="script-editor director-planning-source" aria-label="Guion estructurado del Director IA" value={effectiveStructuredSource} onChange={(event) => updateStructuredSource(event.target.value)} placeholder="ESCENA 1: Título\nLugar: oficina\nPOLI: Texto…" /></label> : <div className="director-planning-linked-source">
        <strong>Fuente conectada: Guion de entrada</strong>
        <code>{shortText(effectiveStructuredSource || 'Todavía no hay un guion estructurado.')}</code>
        <span>Edita el texto en la tarjeta «Guion de entrada»; esta revisión usa exactamente esos bytes y no los modifica.</span>
      </div>)}
      {mode !== 'structured-script' && <label className="director-planning-source-field">
        <span>{mode === 'external-proposal' ? 'JSON de DirectorPlanProposal' : mode === 'creative-brief' ? 'Brief original' : 'Prompt original'}</span>
        <textarea className="script-editor director-planning-source" aria-label={mode === 'external-proposal' ? 'JSON de propuesta externa' : mode === 'creative-brief' ? 'Brief creativo' : 'Prompt del Director IA'} value={source} onChange={(event) => updateSource(event.target.value)} placeholder={mode === 'external-proposal' ? '{ "contractVersion": "1.0.0", ... }' : mode === 'creative-brief' ? 'Describe el objetivo, audiencia y resultado editorial…' : 'Genera un video vertical de 15 segundos sobre…'} />
      </label>}

      <div className="director-planning-form-grid">
        <label><span>Título del proyecto</span><input className="text-input" aria-label="Título de propuesta" value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Título opcional" /></label>
        <label><span>Tema</span><input className="text-input" aria-label="Tema de propuesta" value={topic} onChange={(event) => setTopic(event.target.value)} placeholder="Tema opcional" /></label>
        <label><span>Idioma</span><select aria-label="Idioma de propuesta" value={language} onChange={(event) => setLanguage(event.target.value)}><option value="es-CO">Español · Colombia</option><option value="es-419">Español · Latinoamérica</option><option value="en-US">English · United States</option></select></label>
        <label><span>Formato</span><select aria-label="Formato de propuesta" value={format} onChange={(event) => setFormat(event.target.value as AIVideoFormat)}>{(Object.keys(formatLabels) as AIVideoFormat[]).map((item) => <option key={item} value={item}>{formatLabels[item]}</option>)}</select></label>
        <label><span>Duración objetivo (s)</span><input className="text-input" aria-label="Duración objetivo" type="number" min="1" step="0.1" value={duration} onChange={(event) => setDuration(Math.max(1, Number(event.target.value) || 1))} /></label>
        <label><span>Fotogramas por segundo</span><input className="text-input" aria-label="FPS de propuesta" type="number" min="1" step="1" value={fps} onChange={(event) => setFps(Math.max(1, Math.round(Number(event.target.value) || 1)))} /></label>
        <label><span>Formato narrativo</span><select aria-label="Formato narrativo" value={narrativeFormat} onChange={(event) => setNarrativeFormat(event.target.value as typeof narrativeFormat)}><option value="documentary">Documental</option><option value="explainer">Explicativo</option><option value="interview">Entrevista</option><option value="monologue">Monólogo</option><option value="presentation">Presentación</option><option value="custom">Personalizado</option></select></label>
      </div>
      <label className="director-planning-wide-field"><span>Dirección visual (opcional, editable)</span><textarea className="script-editor" aria-label="Dirección visual" value={visualDirection} onChange={(event) => setVisualDirection(event.target.value)} placeholder="Describe encuadre, movimiento de cámara y tratamiento visual…" /></label>

      <div className="director-planning-actions">
        {mode === 'external-proposal' && <><input ref={fileInput} type="file" hidden accept=".json,application/json" onChange={importProposal} /><button type="button" className="btn btn-secondary" onClick={() => fileInput.current?.click()}><Upload size={13} /> Importar propuesta JSON</button></>}
        <button type="button" className="btn btn-primary" data-testid="director-plan-button" disabled={isPlanning || !sourceText.trim()} onClick={() => void plan()}>{isPlanning ? <LoaderCircle size={13} className="spin" /> : <WandSparkles size={13} />} Planificar para revisión</button>
        {isPlanning && <button type="button" className="btn btn-quiet" onClick={cancel}><XCircle size={13} /> Cancelar</button>}
      </div>
      <div className={`director-planning-status ${planningState}`} data-testid="director-planning-status"><span className="status-dot" /> Estado: {stateLabels[planningState]}</div>

      {result && <section className="director-proposal-review" data-testid="director-proposal-review" aria-label="Revisión de propuesta">
        <div className="director-proposal-review-header"><div><span className="eyebrow">Revisión humana</span><h3>{result.message}</h3></div><span className={`director-review-badge ${result.state}`}>{stateLabels[result.state]}</span></div>
        {proposal && <>
          <div className="director-proposal-meta"><div><small>Título</small><strong>{proposal.brief.title}</strong></div><div><small>Salida</small><strong>{proposal.output.format} · {proposal.output.resolution.width}×{proposal.output.resolution.height} · {proposal.output.fps} fps</strong></div><div><small>Duración</small><strong>{proposal.output.targetDurationSeconds.toFixed(1)} s</strong></div><div><small>Origen</small><strong>{proposal.provenance[0]?.origin ?? 'no declarado'}</strong></div></div>
          <div className="director-proposal-source"><small>Entrada preservada</small><code>{shortText(result.sourceText, 520)}</code></div>
          <div className="director-proposal-scenes"><h4>Escenas · {proposal.scenes.length}</h4>{proposal.scenes.map((scene) => <div className="director-proposal-scene" key={scene.id}><span className="scene-result-tag">{String(scene.sequence).padStart(2, '0')}</span><div><strong>{scene.title}</strong><span>{scene.setting} · {scene.start.toFixed(1)}–{scene.end.toFixed(1)} s · {scene.camera?.shot ?? 'sin plano'} · {scene.camera?.movement ?? 'sin movimiento'}</span><small>{scene.visualDirection ?? proposal.brief.visualDirection ?? 'Sin dirección visual específica'}</small></div></div>)}</div>
          <div className="director-proposal-assets"><h4>Assets requeridos · {proposal.assetRequirements.length}</h4>{proposal.assetRequirements.length === 0 ? <span className="director-muted">No se inventaron ni reservaron assets.</span> : proposal.assetRequirements.map((asset) => <div className="director-proposal-asset" key={asset.id}><span className={`director-asset-status ${asset.status}`} /> <strong>{asset.label}</strong><span>{asset.required ? 'requerido' : 'opcional'} · {asset.status}</span>{asset.description && <small>{asset.description}</small>}</div>)}</div>
          <div className="director-proposal-provenance"><h4>Provenance y capacidades</h4>{proposal.provenance.map((item) => <span key={item.id}>{item.origin} · {item.source}{item.parser ? ` · ${item.parser}` : ''}</span>)}</div>
          <DirectorMultimediaPanel proposal={proposal} onManifestChange={setMultimediaManifest} />
          {multimediaManifest && <DirectorMaterializationPanel proposal={proposal} manifest={multimediaManifest} />}
        </>}
        {validationIssues.length > 0 && <div className="director-proposal-issues"><h4>Validación</h4>{validationIssues.map((item, index) => <div className={`director-proposal-issue ${item.severity}`} key={`${item.code}-${index}`}>{item.severity === 'error' ? <XCircle size={13} /> : <AlertTriangle size={13} />}<div><strong>{item.code}</strong><span>{item.message}</span><small>{item.action}</small></div></div>)}</div>}
        {result.state === 'awaiting-human-review' && <div className="director-review-safe"><CheckCircle2 size={14} /> Esta propuesta está en revisión. Todavía no modifica escenas, timeline, biblioteca ni persistencia.</div>}
        <button type="button" className="btn btn-quiet" onClick={revise}>Revisar otra entrada</button>
      </section>}
    </div>
  </section>;
}
