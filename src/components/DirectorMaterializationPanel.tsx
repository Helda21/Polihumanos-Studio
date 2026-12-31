import { AlertTriangle, CheckCircle2, FileWarning, LockKeyhole, PlaySquare } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import {
  applyMaterializationPlanToProjects,
  createMaterializationApproval,
  createMaterializationPlan,
  type MaterializationPlan,
} from '../lib/aiDirectorTimelineAdapter';
import type { DirectorMultimediaManifest } from '../lib/aiDirectorAssetOrchestration';
import type { DirectorPlanProposal } from '../lib/aiDirectorContracts';
import { useStudioStore } from '../store/useStudioStore';

interface DirectorMaterializationPanelProps {
  proposal: DirectorPlanProposal;
  manifest: DirectorMultimediaManifest;
}

const formatSeconds = (value: number) => `${value.toFixed(2)} s`;

export function DirectorMaterializationPanel({ proposal, manifest }: DirectorMaterializationPanelProps) {
  const { projects, currentProjectId } = useStudioStore();
  const sourceProject = projects.find((project) => project.id === currentProjectId);
  const plan = useMemo<MaterializationPlan | undefined>(() => sourceProject ? createMaterializationPlan(proposal, manifest, sourceProject) : undefined, [proposal, manifest, sourceProject]);
  const [applied, setApplied] = useState(false);
  const [applyError, setApplyError] = useState<string | undefined>();

  useEffect(() => {
    setApplied(false);
    setApplyError(undefined);
  }, [plan?.id]);

  const createProject = () => {
    const currentState = useStudioStore.getState();
    const currentSource = currentState.projects.find((project) => project.id === currentState.currentProjectId);
    if (!currentSource) {
      const message = 'No se encontró el proyecto fuente activo; la operación fue bloqueada.';
      setApplyError(message);
      currentState.showNotice(message);
      return;
    }

    const freshPlan = createMaterializationPlan(proposal, manifest, currentSource);
    const approval = createMaterializationApproval(freshPlan.id);
    const result = applyMaterializationPlanToProjects(currentState.projects, currentState.currentProjectId, freshPlan, approval);
    if (!result.ok || !freshPlan.project) {
      const message = result.errors[0]?.message ?? 'La propuesta cambió y ya no puede materializarse.';
      setApplyError(message);
      currentState.showNotice(message);
      return;
    }

    currentState.addProject(freshPlan.project);
    setApplied(true);
    setApplyError(undefined);
    currentState.showNotice('Proyecto editable creado. El proyecto fuente permanece intacto.');
  };

  const errors = plan?.errors ?? [];
  const warnings = plan?.warnings ?? [];
  const isReady = plan?.status === 'ready' && Boolean(plan.project);

  return <section className="director-materialization-panel" data-testid="director-materialization-panel">
    <div className="director-materialization-header">
      <div>
        <span className="eyebrow">D6B.4 · timeline adapter</span>
        <h3>Vista previa de timeline editable</h3>
        <p>Este paso prepara una copia editable con escenas, clips, audio y subtítulos nativos. No modifica el proyecto actual hasta la aprobación explícita.</p>
      </div>
      <PlaySquare size={17} color="#10b981" />
    </div>

    {!sourceProject && <div className="director-materialization-warning"><AlertTriangle size={13} /> No hay proyecto fuente activo para construir el preview.</div>}
    {plan && <>
      <div className="director-materialization-status" data-testid="materialization-status">
        {isReady ? <CheckCircle2 size={14} /> : <FileWarning size={14} />}
        <strong>{isReady ? 'Listo para aprobación' : 'Bloqueado hasta resolver recursos'}</strong>
        <span>{plan.summary.scenesToCreate} escenas · {plan.summary.clipsToInsert} clips · {plan.summary.assetReferences} referencias · {formatSeconds(plan.summary.expectedDuration)}</span>
      </div>
      <div className="director-materialization-summary" data-testid="materialization-summary">
        <span>Video: {plan.clips.filter((clip) => clip.kind === 'video').length}</span>
        <span>Imagen: {plan.clips.filter((clip) => clip.kind === 'image').length}</span>
        <span>Audio: {plan.clips.filter((clip) => clip.kind === 'audio').length}</span>
        <span>Subtítulos: {plan.clips.filter((clip) => clip.kind === 'subtitle').length}</span>
      </div>
      <div className="director-materialization-clips">
        {plan.clips.length === 0 ? <span className="director-muted">Todavía no hay clips materializables.</span> : plan.clips.map((clip) => <div className="director-materialization-clip" key={clip.id}>
          <span className="director-materialization-kind">{clip.kind}</span>
          <strong>{clip.label}</strong>
          <small>{formatSeconds(clip.start)}–{formatSeconds(clip.end)}{clip.assetId ? ` · ${clip.assetId}` : ''}</small>
        </div>)}
      </div>
      {errors.length > 0 && <div className="director-materialization-issues error" data-testid="materialization-errors"><AlertTriangle size={13} /><div>{errors.map((item, index) => <span key={`${item.code}-${index}`}><strong>{item.code}</strong> {item.message}</span>)}</div></div>}
      {warnings.length > 0 && <div className="director-materialization-issues warning" data-testid="materialization-warnings"><AlertTriangle size={13} /><div>{warnings.map((item, index) => <span key={`${item.code}-${index}`}><strong>{item.code}</strong> {item.message}</span>)}</div></div>}
      {plan.summary.unresolvedRequired.length > 0 && <div className="director-materialization-warning"><AlertTriangle size={13} /> Requeridos pendientes: {plan.summary.unresolvedRequired.join(', ')}</div>}
      {applied && <div className="director-materialization-success" data-testid="materialization-created"><CheckCircle2 size={13} /> Proyecto editable creado y abierto en el editor. El proyecto anterior se conserva.</div>}
      {applyError && <div className="director-materialization-warning"><AlertTriangle size={13} /> {applyError}</div>}
      <div className="director-materialization-actions">
        <button type="button" className="btn btn-primary" data-testid="director-create-editable-project" disabled={!isReady || applied} onClick={createProject}><LockKeyhole size={13} /> {applied ? 'Proyecto creado' : 'Crear proyecto editable'}</button>
        <span>{isReady ? 'Revisa el resumen y aprueba con este botón.' : 'La creación queda deshabilitada hasta que todos los recursos requeridos estén listos.'}</span>
      </div>
    </>}
  </section>;
}
