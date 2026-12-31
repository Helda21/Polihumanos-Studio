# Phase D6B.5 — Informe de implementación

Fecha de ejecución: 2026-12-29/30  
Worktree: `D:\POLIHUMANOS_IA-worktrees\studio-ai-video-mvp`  
Rama: `feature/studio-ai-video-mvp`  
HEAD protegido: `9368eccd69f0f08aae41ae5c7cfcc80110e5811a`

## Resultado

D6B.5 queda técnicamente implementada y validada para el flujo local:

`Director IA determinista → propuesta validada → manifiesto multimedia → aprobación explícita → Project editable → PreviewCanvas/SceneSvg → Remotion → MP4 verificado`.

No se modificó el proyecto original `D:\POLIHUMANOS_IA`, no se instalaron dependencias, no se descargaron modelos y no se creó commit.

## Cambios de D6B.5

- `src/lib/projectRenderReadiness.ts`: nueva compuerta pura de preparación de render. Valida esquema, resolución, FPS, duración, referencias de assets, materialización `media://`, rangos de clips, velocidad, transiciones soportadas, subtítulos, audio y disponibilidad de Remotion. No muta el proyecto.
- `src/lib/projectRenderReadiness.test.ts`: cuatro pruebas unitarias de proyecto válido, asset ausente, rango/audio silencioso y renderer no disponible.
- `scripts/render-project.mjs`: integra la compuerta antes de Remotion y remapea pistas `AudioTrack.assetId` a la ruta materializada del `AudioAsset`. La mutación ocurre únicamente sobre el clon de render.
- `scripts/d6b5-validation.mjs`: genera los dos proyectos desde el adaptador del Director IA, catálogo/manifiesto, plan y aprobación explícita; exporta snapshots, renderiza, ejecuta FFprobe, decodificación completa, análisis RMS y frames representativos.
- `e2e/ai-director-preview-readiness.spec.ts`: comprueba materialización, formato, resolución, subtítulo y preview nativo sin permisos físicos.
- `package.json`: `render:project` usa `node --import tsx/esm` para Node 24.20.0; no cambia dependencias ni lockfiles.

## Compatibilidad y preservación

El checkpoint externo previo a D6B.5 conserva las 91 rutas sucias existentes:

`D:\POLIHUMANOS_IA-phase6b5-baseline-d6b4-20261229\phase6b5-baseline-manifest.json`

SHA-256 del manifiesto: `5E3CBCC6CF84D6EC5C40E8E42836E9786C49C1043E3227D87990D803AB5FCECB`.

Los cambios de D6B4 y anteriores se conservaron. Los nuevos archivos de esta fase se mantienen fuera del árbol original y los MP4/evidencias están bajo `output/`, ignorado por Git.

## Decisiones

1. Se reutiliza `SceneSvg` y `PolihumanosComposition`; no se creó un renderer alternativo.
2. Se usa el adaptador `aiDirectorTimelineAdapter.ts`, no un proyecto manual ajeno al Director IA.
3. Los recursos visuales de prueba son SVG sintéticos locales. El audio son WAV locales ya existentes en `output/`.
4. Se bloquean errores críticos antes de abrir Remotion y se devuelven códigos accionables.
5. La sincronización de subtítulos se reporta como estimada cuando el manifiesto no tiene alineación palabra-audio verificada.

## Limitaciones conocidas

- El preview del navegador y Remotion comparten componentes y funciones de tiempo, pero no se hizo una comparación pixel a pixel de una captura del navegador contra un frame del MP4.
- La revisión con Video Understanding confirmó orden de escenas, subtítulos visibles y transiciones de entrada; no sustituye la aprobación subjetiva humana.
- Los audios son voces pregrabadas locales autorizadas para prueba. No se afirma idioma independiente del audio `real-voice-smoke.wav`.
- El fallo E2E preexistente de Kokoro offline continúa: `e2e/ai-video-studio.spec.ts:31`, el botón `Preescuchar voz` permanece deshabilitado sin el servicio/modelo local. No pertenece a D6B.5 y no se debilitó la prueba.

