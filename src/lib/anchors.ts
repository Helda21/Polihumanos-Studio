import type { AnchorPoint, AnchorPointKind, TimelineElement } from '../types/project';

export const defaultAnchors: Record<AnchorPointKind, AnchorPoint> = {
  floor: { id: 'floor', label: 'Pies / suelo', kind: 'floor', x: 0, y: 0 },
  seat: { id: 'seat', label: 'Cadera / asiento', kind: 'seat', x: 0, y: 0 },
  desk: { id: 'desk', label: 'Objeto / escritorio', kind: 'desk', x: 0, y: 0 },
  hand: { id: 'hand', label: 'Mano', kind: 'hand', x: 0, y: 0 },
  document: { id: 'document', label: 'Documento', kind: 'document', x: 0, y: 0 },
  screen: { id: 'screen', label: 'Pantalla', kind: 'screen', x: 0, y: 0 },
  table: { id: 'table', label: 'Mesa', kind: 'table', x: 0, y: 0 },
  door: { id: 'door', label: 'Manija / puerta', kind: 'door', x: 0, y: 0 },
};

export const anchorLabels: Record<AnchorPointKind, string> = {
  floor: 'Suelo', seat: 'Asiento', desk: 'Escritorio', hand: 'Mano', document: 'Documento', screen: 'Pantalla', table: 'Mesa', door: 'Puerta',
};

export function anchorPointFor(kind: AnchorPointKind, element: TimelineElement): { x: number; y: number } {
  const scale = element.scale || 1;
  if (kind === 'floor') return { x: element.x, y: element.y };
  if (kind === 'hand') return { x: element.x + (element.kind === 'character' ? 8 * scale : 0), y: element.y - 18 * scale };
  if (kind === 'document') return { x: element.x, y: element.y - 8 * scale };
  if (kind === 'screen') return { x: element.x, y: element.y - 4 * scale };
  if (kind === 'desk' || kind === 'table') return { x: element.x, y: element.y };
  if (kind === 'seat') return { x: element.x, y: element.y - 18 * scale };
  if (kind === 'door') return { x: element.x + 10 * scale, y: element.y - 8 * scale };
  return { x: element.x, y: element.y };
}

export function resolveAnchors(elements: TimelineElement[]): TimelineElement[] {
  const byId = new Map(elements.map((element) => [element.id, element]));
  return elements.map((element) => {
    const binding = element.anchor;
    if (!binding?.enabled || !binding.parentId || !binding.parentAnchor || !binding.selfAnchor) return element;
    const parent = byId.get(binding.parentId);
    if (!parent) return element;
    const parentPoint = anchorPointFor(binding.parentAnchor, parent);
    const selfPoint = anchorPointFor(binding.selfAnchor, element);
    const nextX = element.x + (parentPoint.x - selfPoint.x) + (binding.offsetX ?? 0);
    const nextY = element.y + (parentPoint.y - selfPoint.y) + (binding.offsetY ?? 0);
    return { ...element, x: Number(nextX.toFixed(3)), y: Number(nextY.toFixed(3)) };
  });
}
