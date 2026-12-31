import { AlertTriangle, CheckCircle2, FolderOpen, Info, Link2Off, LoaderCircle, Mic2, RefreshCw, XCircle } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import {
  assetKindLabel,
  assetLifecycleLabel,
  assetRoleLabel,
  assignNarrationVoiceProfile,
  assignExistingAsset,
  buildDirectorAssetCatalog,
  createMultimediaManifest,
  isCatalogEntryCompatible,
  removeAssetAssignment,
  requestProviderAssignment,
  type DirectorAssetCatalogEntry,
  type DirectorMultimediaManifest,
} from '../lib/aiDirectorAssetOrchestration';
import type { DirectorAssetRequirement, DirectorPlanProposal } from '../lib/aiDirectorContracts';
import { useStudioStore } from '../store/useStudioStore';

interface DirectorMultimediaPanelProps {
  proposal: DirectorPlanProposal;
  onManifestChange?: (manifest: DirectorMultimediaManifest) => void;
}

const lifecycleClass = (status: string) => `director-resource-status ${status}`;

export function DirectorMultimediaPanel({ proposal, onManifestChange }: DirectorMultimediaPanelProps) {
  const { projects, currentProjectId, setView, showNotice } = useStudioStore();
  const project = projects.find((item) => item.id === currentProjectId);
  const catalog = useMemo(() => project ? buildDirectorAssetCatalog(project) : [], [project]);
  const base = useMemo(() => createMultimediaManifest(proposal, catalog), [proposal, catalog]);
  const [manifest, setManifest] = useState<DirectorMultimediaManifest | undefined>(base.manifest);

  useEffect(() => {
    setManifest(base.manifest);
    if (base.manifest) onManifestChange?.(base.manifest);
  }, [base.manifest, onManifestChange]);

  if (!manifest) return <section className="director-multimedia-panel director-resource-empty" data-testid="director-multimedia-panel"><XCircle size={14} /> No se puede construir el manifiesto multimedia: corrige la propuesta antes de asignar recursos.</section>;

  const ready = manifest.resources.filter((item) => item.lifecycle === 'ready').length;
  const waiting = manifest.resources.filter((item) => item.lifecycle === 'awaiting-assignment').length;
  const providerWaiting = manifest.resources.filter((item) => item.lifecycle === 'awaiting-provider').length;
  const failed = manifest.resources.filter((item) => item.lifecycle === 'failed').length;
  const issueCount = manifest.errors.length + manifest.warnings.length;

  const updateManifest = (next: DirectorMultimediaPanelUpdate) => {
    setManifest(next.manifest);
    onManifestChange?.(next.manifest);
  };
  const assign = (requirement: DirectorAssetRequirement, assetId: string) => {
    if (!assetId) {
      updateManifest(removeAssetAssignment(manifest, requirement.id));
      return;
    }
    const entry = catalog.find((item) => item.id === assetId);
    if (!entry) return;
    const result = assignExistingAsset(manifest, requirement.id, entry);
    updateManifest(result);
    if (result.changed) showNotice(`Recurso asignado a ${requirement.label}. La propuesta sigue sin modificar el timeline.`);
    else if (result.warnings[0]) showNotice(result.warnings[0]);
  };
  const requestProvider = (requirement: DirectorAssetRequirement) => {
    const result = requestProviderAssignment(manifest, requirement.id);
    updateManifest(result);
    if (result.changed) showNotice(`Solicitud preparada para ${requirement.label}; no se llamó a ningún proveedor.`);
    else if (result.warnings[0]) showNotice(result.warnings[0]);
  };
  const assignNarration = (narrationId: string, profileId: string) => {
    const profile = catalog.find((entry) => entry.id === profileId);
    if (!profile) return;
    const result = assignNarrationVoiceProfile(manifest, narrationId, profile);
    updateManifest(result);
    if (result.changed) showNotice('Perfil de voz asociado. Aún falta generar o importar el WAV real; no se creó audio ficticio.');
    else if (result.warnings[0]) showNotice(result.warnings[0]);
  };
  const openLibrary = () => {
    setView('library');
    showNotice('Importa el medio desde la Biblioteca y vuelve al Director IA para asignarlo explícitamente.');
  };

  return <section className="director-multimedia-panel" data-testid="director-multimedia-panel">
    <div className="director-multimedia-header">
      <div><span className="eyebrow">D6B.3 · orquestación multimedia</span><h3>Recursos de la propuesta</h3><p>Asignaciones locales trazables. Esta revisión no crea escenas, clips, audio ni trabajos de proveedor.</p></div>
      <Link2Off size={17} color="#10b981" />
    </div>
    <div className="director-multimedia-summary" data-testid="multimedia-readiness">
      <span className="director-summary-chip ready"><CheckCircle2 size={12} /> {ready} listos</span>
      <span className="director-summary-chip waiting"><LoaderCircle size={12} /> {waiting} por asignar</span>
      <span className="director-summary-chip provider"><Mic2 size={12} /> {providerWaiting} proveedor</span>
      <span className={`director-summary-chip ${failed ? 'failed' : 'neutral'}`}><AlertTriangle size={12} /> {failed + issueCount} incidencias</span>
    </div>
    <div className="director-multimedia-actions"><button type="button" className="btn btn-secondary" onClick={openLibrary}><FolderOpen size={13} /> Abrir biblioteca para importar</button><span><Info size={12} /> Los originales permanecen en la biblioteca; no se copian bytes al manifiesto.</span></div>
    <div className="director-resource-scenes">
      {proposal.scenes.map((scene) => {
        const requirements = proposal.assetRequirements.filter((item) => item.sceneId === scene.id || scene.assetRequirementIds.includes(item.id));
        const narration = manifest.narration.filter((item) => item.sceneId === scene.id);
        return <article className="director-resource-scene" key={scene.id}>
          <div className="director-resource-scene-heading"><span className="scene-result-tag">{String(scene.sequence).padStart(2, '0')}</span><div><strong>{scene.title}</strong><small>{scene.start.toFixed(1)}–{scene.end.toFixed(1)} s · {requirements.length} recursos</small></div></div>
          {requirements.length === 0 ? <div className="director-resource-placeholder">No hay assets visuales reservados; no se inventa contenido.</div> : requirements.map((requirement) => <ResourceRow key={requirement.id} requirement={requirement} manifest={manifest} catalog={catalog} onAssign={assign} onRequestProvider={requestProvider} onOpenLibrary={openLibrary} />)}
          {narration.map((item) => <NarrationRow key={item.id} narration={item} catalog={catalog} onAssign={assignNarration} />)}
        </article>;
      })}
    </div>
    <div className="director-subtitle-readiness"><strong>Subtítulos</strong><span>{manifest.subtitles.timingBasis === 'estimated' ? 'Tiempo estimado por frase' : manifest.subtitles.timingBasis}</span><small>{manifest.subtitles.verifiedAgainstAudio ? 'Verificados contra audio real.' : 'Aún no alineados contra un WAV real; no se declara sincronía verificada.'}</small></div>
    {manifest.unresolvedDependencies.length > 0 && <div className="director-resource-warning"><AlertTriangle size={13} /> Faltan asignaciones: {manifest.unresolvedDependencies.join(', ')}. Puedes revisar la propuesta sin bloquear el resto del flujo.</div>}
  </section>;
}

type DirectorMultimediaPanelUpdate = { manifest: DirectorMultimediaManifest; changed: boolean; warnings: string[] };

function NarrationRow({ narration, catalog, onAssign }: { narration: DirectorMultimediaManifest['narration'][number]; catalog: DirectorAssetCatalogEntry[]; onAssign: (narrationId: string, profileId: string) => void }) {
  const profiles = catalog.filter((entry) => entry.kind === 'voice-profile' && entry.status === 'available');
  return <div className="director-narration-row"><Mic2 size={13} /><div><strong>{narration.speaker}</strong><p>{narration.text}</p><small>{narration.language} · {assetLifecycleLabel[narration.lifecycle]} · duración estimada {narration.requestedDurationSeconds?.toFixed(2)} s</small><small>{narration.alignmentVerified ? 'Alineación verificada' : 'Sin alineación palabra a palabra'}</small>{profiles.length > 0 && <select aria-label={`Perfil de voz de ${narration.speaker}`} value={narration.voiceProfileId ?? ''} onChange={(event) => onAssign(narration.narrationId, event.target.value)}><option value="">Sin perfil de voz</option>{profiles.map((profile) => <option key={profile.id} value={profile.id}>{profile.name}</option>)}</select>}</div></div>;
}

function ResourceRow({ requirement, manifest, catalog, onAssign, onRequestProvider, onOpenLibrary }: { requirement: DirectorAssetRequirement; manifest: DirectorMultimediaManifest; catalog: DirectorAssetCatalogEntry[]; onAssign: (requirement: DirectorAssetRequirement, assetId: string) => void; onRequestProvider: (requirement: DirectorAssetRequirement) => void; onOpenLibrary: () => void }) {
  const resource = manifest.resources.find((item) => item.requirementId === requirement.id);
  if (!resource) return null;
  const selectedId = resource.assignedAssetId ?? resource.assignedVoiceProfileId ?? '';
  const compatible = catalog.filter((entry) => isCatalogEntryCompatible(requirement, entry).compatible);
  const selected = catalog.find((entry) => entry.id === selectedId);
  return <div className="director-resource-row" data-testid="multimedia-asset-row">
    <div className="director-resource-copy"><span className={lifecycleClass(resource.lifecycle)}>{assetLifecycleLabel[resource.lifecycle]}</span><strong>{requirement.label}</strong><small>{assetRoleLabel[requirement.role]} · {assetKindLabel[requirement.kind]} · {requirement.required ? 'requerido' : 'opcional'}</small>{selected && <small>Asignado: {selected.name}</small>}{resource.error && <small className="danger-text">{resource.error}</small>}</div>
    <div className="director-resource-controls"><select aria-label={`Asignación de ${requirement.label}`} value={selectedId} onChange={(event) => onAssign(requirement, event.target.value)}><option value="">Sin asignar</option>{compatible.map((entry) => <option key={entry.id} value={entry.id}>{entry.name} · {entry.source}</option>)}</select>{requirement.requestedSource === 'provider' || requirement.requestedSource === 'generated-local' ? <button type="button" className="layer-action" onClick={() => onRequestProvider(requirement)} title="Preparar la solicitud sin ejecutar el proveedor"><RefreshCw size={11} /> Preparar</button> : <button type="button" className="layer-action" onClick={onOpenLibrary} title="Abrir el flujo de importación"><FolderOpen size={11} /></button>}</div>
  </div>;
}
