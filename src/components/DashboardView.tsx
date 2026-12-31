import { useRef } from 'react';
import { ArrowRight, CheckCircle2, Clock3, Copy, Download, FileVideo, FolderOpen, MoreHorizontal, Plus, Upload, Users, WandSparkles } from 'lucide-react';
import { seriesTemplates } from '../data/library';
import { poli20PresentationProject } from '../data/poli20Project';
import { getProjectValidationMessage, parseProject } from '../lib/projectSchema';
import { useStudioStore } from '../store/useStudioStore';

const download = (name: string, content: string, mime = 'application/json') => {
  const url = URL.createObjectURL(new Blob([content], { type: mime }));
  const link = document.createElement('a');
  link.href = url; link.download = name; link.click(); URL.revokeObjectURL(url);
};

export function DashboardView() {
  const { projects, setCurrentProject, setView, addProject, duplicateCurrentProject, deleteProject, showNotice, importProject } = useStudioStore();
  const fileInput = useRef<HTMLInputElement>(null);
  const produced = projects.filter((project) => project.status === 'ready').length + 3;
  const editing = projects.filter((project) => project.status === 'editing').length;

  const handleImport = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    void file.text().then((content) => {
      try {
        const project = parseProject(JSON.parse(content));
        importProject(project);
        showNotice('Proyecto importado y abierto en el editor.');
      } catch (error) {
        showNotice(getProjectValidationMessage(error));
      }
    });
    event.target.value = '';
  };
  const openPoli20 = () => {
    const existing = projects.find((project) => project.id === poli20PresentationProject.id);
    if (existing) setCurrentProject(existing.id); else importProject(poli20PresentationProject);
    setView('editor');
    showNotice('POLI 2.0 — Presentación oficial abierta.');
  };

  return (
    <div className="page dashboard-page">
      <div className="page-header">
        <div>
          <div className="eyebrow">Panel de producción</div>
          <h1>Buenos días, David<span className="accent-dot">.</span></h1>
          <p className="page-description">Un lugar para convertir investigación, memoria y pensamiento crítico en piezas audiovisuales con identidad.</p>
        </div>
        <div className="button-row">
          <input ref={fileInput} type="file" accept=".json,application/json" hidden onChange={handleImport} />
          <button className="btn btn-secondary" onClick={() => fileInput.current?.click()}><Upload size={14} /> Importar proyecto</button>
          <button className="btn btn-quiet" onClick={openPoli20}><FileVideo size={14} /> Abrir POLI 2.0</button>
          <button className="btn btn-primary" onClick={() => addProject()}><Plus size={14} /> Nuevo proyecto</button>
        </div>
      </div>

      <div className="metrics-grid">
        <Metric label="Proyectos creados" value={String(projects.length + 7)} icon={<FolderOpen size={15} />} trend="+2 este mes" />
        <Metric label="Videos producidos" value={String(produced)} icon={<FileVideo size={15} />} trend="+18% vs. anterior" />
        <Metric label="En edición" value={String(editing).padStart(2, '0')} icon={<Clock3 size={15} />} trend="2 requieren atención" neutral />
        <Metric label="Biblioteca creativa" value="06" small="personajes" icon={<Users size={15} />} trend="+24 recursos" highlight />
      </div>

      <div className="dashboard-grid">
        <section>
          <div className="section-heading"><h2>Proyectos recientes</h2><button className="section-link" onClick={() => setView('editor')}>Ver todos <ArrowRight size={13} /></button></div>
          <div className="project-table">
            <div className="project-row table-header"><div>Proyecto</div><div>Serie</div><div>Formato</div><div>Estado</div><div /></div>
            {projects.slice(0, 5).map((project) => (
              <div className="project-row" key={project.id}>
                <button className="project-cell project-name-cell" onClick={() => { setCurrentProject(project.id); setView('editor'); }}>
                  <span className="project-thumbnail" />
                  <span><span className="project-name">{project.name}</span><span className="project-meta">{project.episode} · Editado hace 2 h</span></span>
                </button>
                <div className="project-cell"><span className="series-pill">{project.series}</span></div>
                <div className="project-cell muted">{project.resolution.width === 1080 && project.resolution.height === 1920 ? '9:16' : '16:9'} <span className="muted">· {project.fps} fps</span></div>
                <div className="project-cell"><span className="status-pill"><span className="status-dot" /> {project.status === 'editing' ? 'En edición' : 'Listo'}</span></div>
                <div className="project-cell"><button className="row-more" aria-label={`Más acciones para ${project.name}`} onClick={() => { duplicateCurrentProject(); showNotice('Proyecto duplicado.'); }}><MoreHorizontal size={15} /></button></div>
              </div>
            ))}
          </div>
          <div className="dashboard-lower-actions">
            <button className="btn btn-quiet" onClick={() => { const id = duplicateCurrentProject(); setCurrentProject(id); showNotice('Copia creada desde el proyecto actual.'); }}><Copy size={13} /> Duplicar proyecto activo</button>
            <button className="btn btn-quiet" onClick={() => { const current = projects[0]; if (current) { download(`${current.id}.json`, JSON.stringify(current, null, 2)); showNotice('JSON editable descargado.'); } }}><Download size={13} /> Exportar JSON</button>
            {projects.length > 1 && <button className="btn btn-quiet danger-button" onClick={() => { deleteProject(projects[projects.length - 1].id); showNotice('Proyecto eliminado.'); }}>Eliminar último proyecto</button>}
          </div>
        </section>

        <section>
          <div className="section-heading"><h2>Series de Polihumanos</h2><button className="section-link" onClick={() => setView('library')}>Administrar <ArrowRight size={13} /></button></div>
          <div className="series-list">
            {seriesTemplates.slice(0, 6).map((series) => <button className="series-card" key={series.id} style={{ '--series-color': series.color } as React.CSSProperties} onClick={() => { addProject(); showNotice(`Plantilla de ${series.name} preparada.`); }}><span className="series-marker" /><span className="series-card-copy"><span className="series-card-title">{series.name}</span><p>{series.description}</p></span><span className="series-count">{String(series.episodes).padStart(2, '0')}</span></button>)}
          </div>
          <div className="production-summary"><div className="summary-icon"><WandSparkles size={16} /></div><div><strong>Tu próximo episodio</strong><p>El derecho de petición está listo para previsualizar.</p></div><CheckCircle2 size={16} color="#10b981" /></div>
        </section>
      </div>
    </div>
  );
}

function Metric({ label, value, small, icon, trend, neutral, highlight }: { label: string; value: string; small?: string; icon: React.ReactNode; trend: string; neutral?: boolean; highlight?: boolean }) {
  return <div className={`metric-card ${highlight ? 'highlight' : ''}`}><div className="metric-card-top"><span>{label}</span><span className="metric-icon">{icon}</span></div><div className="metric-value">{value}{small && <small>{small}</small>}</div><div className={`metric-trend ${neutral ? 'neutral' : ''}`}>{trend}</div></div>;
}
