import { useRef } from 'react';
import { ArrowLeft, Captions, FileJson, History, PackageOpen, Play, Redo2, Save, Scissors, Undo2, Upload, Video } from 'lucide-react';
import { getProjectValidationMessage, parseProject } from '../lib/projectSchema';
import { createProjectTransfer, importProjectTransfer, parseProjectTransfer, projectTransferError } from '../lib/projectPersistence';
import { parseSrt, serializeSrt, serializeTxt, serializeVtt } from '../lib/srt';
import { useStudioStore } from '../store/useStudioStore';
import { AssetLibrary } from './AssetLibrary';
import { Inspector } from './Inspector';
import { PreviewCanvas } from './PreviewCanvas';
import { Timeline } from './Timeline';

const formatDuration = (seconds: number) => `${Math.floor(seconds / 60).toString().padStart(2, '0')}:${Math.floor(seconds % 60).toString().padStart(2, '0')}`;
const download = (name: string, content: string, mime = 'application/json') => { const url = URL.createObjectURL(new Blob([content], { type: mime })); const link = document.createElement('a'); link.href = url; link.download = name; link.click(); URL.revokeObjectURL(url); };

export function EditorView() {
  const { projects, currentProjectId, setView, showNotice, updateProject, importProject, historyPast, historyFuture, undo, redo } = useStudioStore();
  const project = projects.find((item) => item.id === currentProjectId);
  const jsonInput = useRef<HTMLInputElement>(null);
  const transferInput = useRef<HTMLInputElement>(null);
  const srtInput = useRef<HTMLInputElement>(null);
  if (!project) return null;

  const exportProject = () => { download(`${project.id}.json`, JSON.stringify(project, null, 2)); showNotice('Proyecto JSON exportado.'); };
  const exportTransfer = async () => {
    try {
      const bundle = await createProjectTransfer(project);
      download(`${project.id}.polihumanos.json`, JSON.stringify(bundle), 'application/json');
      showNotice('Paquete portable exportado con sus referencias multimedia.');
    } catch (error) {
      showNotice(`No se pudo exportar el paquete: ${projectTransferError(error)}`);
    }
  };
  const exportSubtitles = () => { const cues = project.scenes.flatMap((scene, sceneIndex) => { const offset = project.scenes.slice(0, sceneIndex).reduce((sum, item) => sum + item.duration, 0); return scene.subtitles.map((cue) => ({ ...cue, start: cue.start + offset, end: cue.end + offset })); }); download(`${project.id}.srt`, serializeSrt(cues), 'text/plain;charset=utf-8'); showNotice('Subtítulos SRT exportados.'); };
  const exportVtt = () => { const cues = project.scenes.flatMap((scene, sceneIndex) => { const offset = project.scenes.slice(0, sceneIndex).reduce((sum, item) => sum + item.duration, 0); return scene.subtitles.map((cue) => ({ ...cue, start: cue.start + offset, end: cue.end + offset })); }); download(`${project.id}.vtt`, serializeVtt(cues), 'text/vtt;charset=utf-8'); showNotice('Subtítulos VTT exportados.'); };
  const exportTxt = () => { const cues = project.scenes.flatMap((scene, sceneIndex) => { const offset = project.scenes.slice(0, sceneIndex).reduce((sum, item) => sum + item.duration, 0); return scene.subtitles.map((cue) => ({ ...cue, start: cue.start + offset, end: cue.end + offset })); }); download(`${project.id}.txt`, serializeTxt(cues), 'text/plain;charset=utf-8'); showNotice('Guion TXT exportado.'); };
  const importJson = (event: React.ChangeEvent<HTMLInputElement>) => { const file = event.target.files?.[0]; if (!file) return; void file.text().then((content) => { try { importProject(parseProject(JSON.parse(content))); showNotice('Proyecto JSON importado.'); } catch (error) { showNotice(getProjectValidationMessage(error)); } }); event.target.value = ''; };
  const importTransfer = (event: React.ChangeEvent<HTMLInputElement>) => { const file = event.target.files?.[0]; if (!file) return; void file.text().then(async (content) => { try { const bundle = parseProjectTransfer(JSON.parse(content)); const imported = await importProjectTransfer(bundle); importProject(imported); showNotice(`Paquete importado desde ${bundle.origin}.`); } catch (error) { showNotice(`Transferencia rechazada: ${projectTransferError(error)}`); } }); event.target.value = ''; };
  const importSubtitles = (event: React.ChangeEvent<HTMLInputElement>) => { const file = event.target.files?.[0]; if (!file) return; void file.text().then((content) => { const cues = parseSrt(content); useStudioStore.getState().updateSubtitles(cues); showNotice(`${cues.length} subtítulos importados.`); }); event.target.value = ''; };

  return <div className="editor-page">
    <div className="editor-toolbar"><div className="editor-project-label"><button className="small-icon-btn" onClick={() => setView('dashboard')} aria-label="Volver al dashboard"><ArrowLeft size={16} /></button><div className="editor-project-mark"><Video size={15} /></div><div><div className="editor-project-name">{project.name}</div><div className="editor-project-meta">{project.series} · {project.episode} · {formatDuration(project.duration)} · {project.resolution.width}×{project.resolution.height} · {project.fps} fps · revisión {project.updatedAt.slice(0, 16).replace('T', ' ')}</div></div></div><div className="editor-toolbar-actions"><button className="small-icon-btn" title="Deshacer" aria-label="Deshacer" disabled={!historyPast.length} onClick={undo}><Undo2 size={15} /></button><button className="small-icon-btn" title="Rehacer" aria-label="Rehacer" disabled={!historyFuture.length} onClick={redo}><Redo2 size={15} /></button><span className="toolbar-divider" /><button className="small-icon-btn" title="Historial local" aria-label="Historial local" onClick={() => showNotice(`${historyPast.length} cambios en historial local.`)}><History size={15} /></button><button className="btn btn-secondary" onClick={() => { updateProject({ updatedAt: new Date().toISOString() }); showNotice('Cambios guardados en almacenamiento local.'); }}><Save size={13} /> Guardar</button><button className="btn btn-secondary" onClick={() => { exportProject(); showNotice(`Snapshot listo para render: ${project.name} · ${formatDuration(project.duration)} · ${project.resolution.width}×${project.resolution.height} · ${project.fps} fps · ${project.exportConfig.quality}.`); }}><Play size={12} /> Renderizar snapshot</button></div></div>
    <div className="editor-toolbar-status"><span><span className="status-dot" /> Guardado local · multimedia persistente</span><span>Arrastra clips desde Biblioteca para editarlos</span></div>
    <div className="editor-grid"><AssetLibrary /><PreviewCanvas /><Inspector /><Timeline /></div>
    <div className="editor-utility-bar"><div><input ref={jsonInput} type="file" hidden accept=".json,application/json" onChange={importJson} /><input ref={transferInput} type="file" hidden accept=".polihumanos-project.json,.polihumanos.json,.json,application/json" onChange={importTransfer} /><input ref={srtInput} type="file" hidden accept=".srt,text/plain" onChange={importSubtitles} /><button className="btn btn-quiet" onClick={() => jsonInput.current?.click()}><Upload size={12} /> Importar JSON</button><button className="btn btn-quiet" onClick={exportProject}><FileJson size={12} /> Exportar JSON</button><button className="btn btn-quiet" onClick={() => void exportTransfer()}><PackageOpen size={12} /> Exportar paquete</button><button className="btn btn-quiet" onClick={() => transferInput.current?.click()}><PackageOpen size={12} /> Importar paquete</button><button className="btn btn-quiet" onClick={() => srtInput.current?.click()}><Captions size={12} /> Importar SRT</button><button className="btn btn-quiet" onClick={exportSubtitles}>SRT</button><button className="btn btn-quiet" onClick={exportVtt}>VTT</button><button className="btn btn-quiet" onClick={exportTxt}>TXT</button></div><span><Scissors size={12} /> v0.4.2 · Hybrid Editor + Multimedia Timeline + Voice Studio Pro</span></div>
  </div>;
}
