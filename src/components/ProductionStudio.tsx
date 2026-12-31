import { useEffect, useState } from 'react';
import { Archive, CalendarDays, CheckCircle2, Clapperboard, Copy, FileText, FolderOpen, Plus, Save, ShieldCheck } from 'lucide-react';
import { seriesTemplates } from '../data/library';
import { makeId } from '../lib/id';
import { useStudioStore } from '../store/useStudioStore';
import type { ProductionStatus, Project, SeriesTemplate } from '../types/project';

const statusLabels: Record<ProductionStatus, string> = { idea: 'Idea', scripted: 'Guion estructurado', 'in-production': 'En producción', review: 'En revisión', approved: 'Aprobado', scheduled: 'Programado', published: 'Publicado manualmente' };

const clone = <T,>(value: T): T => JSON.parse(JSON.stringify(value)) as T;

export function ProductionStudio() {
  const { projects, currentProjectId, setCurrentProject, addProject, updateProject, showNotice } = useStudioStore();
  const currentProject = projects.find((project) => project.id === currentProjectId) ?? projects[0];
  const [templates, setTemplates] = useState<SeriesTemplate[]>(seriesTemplates);
  const [selectedTemplateId, setSelectedTemplateId] = useState(seriesTemplates[0]?.id ?? 'custom');
  const [templateName, setTemplateName] = useState('');

  useEffect(() => {
    const saved = window.localStorage.getItem('polihumanos-series-templates');
    if (saved) { try { setTemplates([...seriesTemplates, ...(JSON.parse(saved) as SeriesTemplate[])]); } catch { /* ignore invalid local template storage */ } }
  }, []);

  if (!currentProject) return null;
  const production = currentProject.production ?? { status: 'idea' as const };
  const selectedTemplate = templates.find((template) => template.id === selectedTemplateId) ?? templates[0];

  const createEpisode = () => {
    if (!selectedTemplate) return;
    const next: Project = clone({ ...currentProject, id: makeId('project'), name: `${selectedTemplate.name} · episodio nuevo`, series: selectedTemplate.name, episode: `Episodio ${String(selectedTemplate.episodes + 1).padStart(3, '0')}`, description: selectedTemplate.description, format: selectedTemplate.format ?? currentProject.format, duration: 8, scenes: [{ id: makeId('scene'), number: 1, title: 'Escena nueva', setting: selectedTemplate.settings?.[0] ?? 'office', duration: 8, camera: 'medium', transition: 'fade', elements: [], subtitles: [] }], audioAssets: [], audioTracks: [], subtitles: [], scriptSource: '', production: { status: 'idea', platform: 'YouTube / redes', socialDescription: '', sources: [] }, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() });
    addProject(next);
    showNotice(`Episodio creado desde la plantilla “${selectedTemplate.name}”.`);
  };

  const saveTemplate = () => {
    const name = templateName.trim() || `${currentProject.series} · plantilla`;
    const template: SeriesTemplate = { id: makeId('template'), name, description: currentProject.description, color: '#10b981', episodes: 0, tone: 'Configuración editorial guardada', format: currentProject.format, settings: currentProject.scenes.map((scene) => scene.setting).filter((value, index, values) => values.indexOf(value) === index), targetDuration: currentProject.duration, subtitles: currentProject.exportConfig.includeSubtitles, music: currentProject.audioTracks.some((track) => track.type === 'music'), editable: true, createdAt: new Date().toISOString() };
    const custom = [...templates.filter((item) => !seriesTemplates.some((base) => base.id === item.id)), template];
    window.localStorage.setItem('polihumanos-series-templates', JSON.stringify(custom));
    setTemplates([...seriesTemplates, ...custom]); setSelectedTemplateId(template.id); setTemplateName(''); showNotice('Plantilla editable guardada en almacenamiento local.');
  };

  const updateProduction = (patch: Partial<typeof production>) => updateProject({ production: { ...production, ...patch } });

  return <div className="production-page"><div className="page-header"><div><div className="eyebrow">Hito J · gestión editorial</div><h1>Production Studio<span className="accent-dot">.</span></h1><p className="page-description">Episodios, plantillas, fuentes, estados y revisiones. La publicación siempre queda bajo decisión humana.</p></div><div className="provider-chip active"><span className="status-dot" />Almacenamiento local</div></div><div className="production-layout"><section className="voice-card"><div className="voice-card-header"><div><span className="eyebrow">Episodios</span><h2>Proyectos en producción</h2></div><Clapperboard size={18} /></div><div className="production-project-list">{projects.map((project) => <button className={`production-project-row ${project.id === currentProject.id ? 'active' : ''}`} key={project.id} onClick={() => setCurrentProject(project.id)}><div><strong>{project.name}</strong><small>{project.series} · {project.episode}</small></div><span>{statusLabels[project.production?.status ?? 'idea']}</span></button>)}</div></section><section className="voice-card"><div className="voice-card-header"><div><span className="eyebrow">Nuevo episodio</span><h2>Plantillas configurables</h2></div><FolderOpen size={18} /></div><div className="production-template-grid">{templates.map((template) => <button className={`production-template-card ${template.id === selectedTemplateId ? 'selected' : ''}`} key={template.id} onClick={() => setSelectedTemplateId(template.id)}><span style={{ background: template.color }} /><strong>{template.name}</strong><small>{template.tone} · {template.targetDuration ?? 60}s objetivo</small></button>)}</div><div className="button-row"><button className="btn btn-primary" onClick={createEpisode}><Plus size={13} /> Crear episodio</button><input className="text-input" value={templateName} onChange={(event) => setTemplateName(event.target.value)} placeholder="Nombre de plantilla nueva" /><button className="btn btn-secondary" onClick={saveTemplate}><Save size={13} /> Guardar configuración</button></div></section></div><section className="voice-card production-editor-card"><div className="voice-card-header"><div><span className="eyebrow">Ficha del episodio</span><h2>{currentProject.name}</h2></div><span className="production-status-pill">{statusLabels[production.status]}</span></div><div className="production-form-grid"><label>Estado<select value={production.status} onChange={(event) => updateProduction({ status: event.target.value as ProductionStatus })}>{(Object.keys(statusLabels) as ProductionStatus[]).map((status) => <option key={status} value={status}>{statusLabels[status]}</option>)}</select></label><label>Fecha de publicación <input type="date" value={production.releaseDate ?? ''} onChange={(event) => updateProduction({ releaseDate: event.target.value })} /></label><label>Plataforma <input value={production.platform ?? ''} onChange={(event) => updateProduction({ platform: event.target.value })} placeholder="YouTube, Instagram…" /></label><label>Capítulos / duración <input value={`${currentProject.episode} · ${currentProject.duration.toFixed(1)}s`} readOnly /></label></div><label className="production-wide-field">Descripción para redes<textarea value={production.socialDescription ?? ''} onChange={(event) => updateProduction({ socialDescription: event.target.value })} placeholder="Texto editorial, no publicado automáticamente…" /></label><label className="production-wide-field">Fuentes consultadas<textarea value={(production.sources ?? []).join('\n')} onChange={(event) => updateProduction({ sources: event.target.value.split(/\r?\n/).map((value) => value.trim()).filter(Boolean) })} placeholder="Una URL o referencia por línea" /></label><div className="production-metadata-grid"><div><Archive size={15} /><strong>Escenas</strong><span>{currentProject.scenes.length}</span></div><div><FileText size={15} /><strong>Assets</strong><span>{currentProject.assets.length + currentProject.audioAssets.length}</span></div><div><CalendarDays size={15} /><strong>Última actualización</strong><span>{new Date(currentProject.updatedAt).toLocaleString()}</span></div><div><CheckCircle2 size={15} /><strong>Último render</strong><span>{production.lastRender ? `${production.lastRender.fileName} · ${production.lastRender.verified ? 'verificado' : 'pendiente'}` : 'Aún no registrado'}</span></div></div><div className="production-notice"><ShieldCheck size={15} /><span>La gestión de estado no publica, despliega ni sobrescribe archivos. Los renders y exports se mantienen como variantes independientes para revisión.</span></div></section><section className="voice-card"><div className="voice-card-header"><div><span className="eyebrow">Revisión</span><h2>Variantes de entrega</h2></div><Copy size={17} /></div><div className="production-variants"><span>Full · audio + subtítulos</span><span>Clean · sin subtítulos</span><span>No voices · control gráfico</span><span>WAV / MP3 · assets de voz</span></div><p className="voice-honest-note">La exportación automatizada se ejecuta desde los scripts de render y queda fuera del flujo de publicación. Esta pantalla sólo registra los metadatos de revisión.</p></section></div>;
}
