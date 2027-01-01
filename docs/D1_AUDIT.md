# Auditoría Hito D.1 · 2026-11-18

| Módulo | Estado | Evidencia |
| --- | --- | --- |
| Precision Engine | Conservado | `src/lib/precision.ts`, typecheck y E2E existentes |
| Poli Pro / Poli Mini | Conservado | `CharacterSvg`, `SceneSvg`, proyecto oficial y tests existentes |
| Voice Studio / Kokoro | Operativo | `npm run verify:kokoro`, proveedor 0.6.1, Python 3.12.10 |
| Script-to-Video | Conservado | parser determinista y plan editable |
| Production Studio | Conservado | episodios, plantillas y metadatos locales |
| Constitution Engine | Conservado | fuente del Artículo 23 en `src/data/constitution.ts` |
| Timeline / undo-redo | Conservado | acciones Zustand y regresiones existentes |
| Render Remotion | Conservado | build y render del episodio local previos a D.1 |
| Persistencia | Estabilizada | IndexedDB para blobs; `localStorage` sólo manifiestos |
| Orígenes locales | Estabilizados | canónico `127.0.0.1:5173`, aviso y paquete portable |

## Alcance ejecutado

D.1 no implementa todavía reproducción, recorte, PiP, grabación ni conversión FFmpeg. La bóveda registra y conserva archivos autorizados sin fingir que un contenedor no reproducible ya está editado. Esas capacidades se auditarán en D.2–D.4.
