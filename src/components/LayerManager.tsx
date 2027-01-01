import { ArrowDown, ArrowDownToLine, ArrowUp, ArrowUpToLine, Copy, Eye, EyeOff, Folder, Layers3, Lock, Trash2, Unlock, Ungroup, Users } from 'lucide-react';
import { makeId } from '../lib/id';
import { useStudioStore } from '../store/useStudioStore';
import type { Scene, TimelineElement } from '../types/project';

export function LayerManager({ scene }: { scene: Scene | undefined }) {
  const { selectedElementIds, setSelectedElements, toggleSelectedElement, updateElement, duplicateElement, removeElement, reorderElement, groupElements, ungroupElements, showNotice } = useStudioStore();
  if (!scene) return <div className="inspector-empty"><Layers3 size={22} /><p>Selecciona una escena para administrar sus capas.</p></div>;
  const ordered = scene.elements.slice().sort((a, b) => b.layer - a.layer);
  const groups = new Map<string, TimelineElement[]>();
  ordered.forEach((element) => { if (element.groupId) groups.set(element.groupId, [...(groups.get(element.groupId) ?? []), element]); });
  const topLayer = Math.max(...scene.elements.map((element) => element.layer), 0);
  const moveLayer = (element: TimelineElement, direction: 'up' | 'down') => {
    const ascending = scene.elements.slice().sort((a, b) => a.layer - b.layer);
    const index = ascending.findIndex((item) => item.id === element.id);
    reorderElement(scene.id, element.id, Math.max(0, Math.min(ascending.length - 1, index + (direction === 'up' ? 1 : -1))));
  };
  const select = (element: TimelineElement, event: React.MouseEvent) => {
    if (event.shiftKey || event.metaKey || event.ctrlKey) toggleSelectedElement(element.id); else setSelectedElements([element.id]);
  };
  const renderRow = (element: TimelineElement, nested = false) => {
    const index = scene.elements.slice().sort((a, b) => a.layer - b.layer).findIndex((item) => item.id === element.id);
    return <div className={`layer-row ${selectedElementIds.includes(element.id) ? 'selected' : ''} ${nested ? 'nested' : ''}`} key={element.id} onClick={(event) => select(element, event)}>
      <span className="layer-kind">{element.kind === 'character' ? <Users size={11} /> : element.kind === 'text' ? 'T' : <Layers3 size={11} />}</span>
      <input aria-label={`Renombrar ${element.name}`} value={element.name} onChange={(event) => updateElement(scene.id, element.id, { name: event.target.value })} onClick={(event) => event.stopPropagation()} />
      <button className="layer-action" title={element.visible === false ? 'Mostrar' : 'Ocultar'} aria-label={element.visible === false ? `Mostrar ${element.name}` : `Ocultar ${element.name}`} onClick={(event) => { event.stopPropagation(); updateElement(scene.id, element.id, { visible: element.visible === false }); }}>{element.visible === false ? <EyeOff size={11} /> : <Eye size={11} />}</button>
      <button className="layer-action" title={element.locked ? 'Desbloquear' : 'Bloquear'} aria-label={element.locked ? `Desbloquear ${element.name}` : `Bloquear ${element.name}`} onClick={(event) => { event.stopPropagation(); updateElement(scene.id, element.id, { locked: !element.locked }); }}>{element.locked ? <Lock size={11} /> : <Unlock size={11} />}</button>
      <button className="layer-action" title="Subir" aria-label={`Subir ${element.name}`} disabled={index >= scene.elements.length - 1} onClick={(event) => { event.stopPropagation(); moveLayer(element, 'up'); }}><ArrowUp size={11} /></button>
      <button className="layer-action" title="Bajar" aria-label={`Bajar ${element.name}`} disabled={index <= 0} onClick={(event) => { event.stopPropagation(); moveLayer(element, 'down'); }}><ArrowDown size={11} /></button>
      <button className="layer-action" title="Traer al frente" aria-label={`Traer al frente ${element.name}`} disabled={index >= scene.elements.length - 1} onClick={(event) => { event.stopPropagation(); reorderElement(scene.id, element.id, scene.elements.length - 1); }}><ArrowUpToLine size={11} /></button>
      <button className="layer-action" title="Enviar al fondo" aria-label={`Enviar al fondo ${element.name}`} disabled={index <= 0} onClick={(event) => { event.stopPropagation(); reorderElement(scene.id, element.id, 0); }}><ArrowDownToLine size={11} /></button>
      <button className="layer-action" title="Duplicar" aria-label={`Duplicar ${element.name}`} onClick={(event) => { event.stopPropagation(); const id = duplicateElement(scene.id, element.id); if (id) setSelectedElements([id]); }}><Copy size={11} /></button>
      <button className="layer-action danger" title="Eliminar" aria-label={`Eliminar ${element.name}`} onClick={(event) => { event.stopPropagation(); removeElement(scene.id, element.id); showNotice('Capa eliminada.'); }}><Trash2 size={11} /></button>
    </div>;
  };
  const groupIds = new Set(groups.keys());
  return <div className="layers-panel">
    <div className="layer-toolbar"><span>{scene.elements.length} capas · instanceId</span><div><button className="btn btn-quiet" disabled={selectedElementIds.length < 2} onClick={() => groupElements(scene.id, selectedElementIds, makeId('group'))}><Folder size={11} /> Agrupar</button><button className="btn btn-quiet" disabled={!selectedElementIds.some((id) => scene.elements.find((element) => element.id === id)?.groupId)} onClick={() => ungroupElements(scene.id, selectedElementIds)}><Ungroup size={11} /> Separar</button></div></div>
    <div className="layer-summary"><span className="status-dot" /> Orden de composición · {topLayer} niveles</div>
    <div className="layer-tree">{ordered.map((element) => {
      if (element.groupId && groupIds.has(element.groupId)) {
        if (groups.get(element.groupId)?.[0].id !== element.id) return null;
        return <div className="layer-group" key={element.groupId}><div className="layer-group-title"><Folder size={11} /> Grupo · {element.groupId.slice(-6)}</div>{groups.get(element.groupId)?.map((child) => renderRow(child, true))}</div>;
      }
      return renderRow(element);
    })}</div>
    {!scene.elements.length && <div className="layer-empty"><Layers3 size={18} /><span>Aún no hay capas en esta escena.</span></div>}
  </div>;
}
