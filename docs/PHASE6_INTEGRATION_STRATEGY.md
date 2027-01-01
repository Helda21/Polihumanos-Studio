# Phase 6 — Estrategia de integración segura

## Decisión actual

**NO-GO para integrar ahora.** Los dos worktrees apuntan al mismo commit
`9368eccd69f0f08aae41ae5c7cfcc80110e5811a`, pero ambos contienen cambios sin
confirmar y 20 rutas compartidas con hashes distintos. No es seguro usar un
merge, una copia de directorio ni reemplazar el estado del proyecto original.

El proyecto original conserva 39 cambios que no están autorizados para ser
descartados. Esta estrategia describe una futura integración supervisada; no
la ejecuta.

## Principios de preservación

1. El original `D:\POLIHUMANOS_IA` es una fuente protegida. No se usa como
   destino de escritura durante la preparación.
2. Antes de cualquier aplicación se crea un manifest externo de la rama,
   HEAD, estado Git, tamaño y SHA-256 de cada ruta sucia del original.
3. El estado D6B.7 se conserva en el worktree aislado y en el checkpoint
   externo `D:\POLIHUMANOS_IA-phase6b8-baseline-d6b7-20261230-102039`.
4. La integración se realiza en un tercer worktree autorizado, no sobre el
   original ni sobre el worktree de evidencia.
5. Cada lote se valida antes de aplicar el siguiente. Los medios, modelos,
   `node_modules`, outputs y credenciales nunca se copian al repositorio.

## Entorno recomendado

Crear, solo tras aprobación independiente, un worktree de integración desde
el estado que el propietario defina como baseline. Si se necesita conservar
los 39 cambios originales, la baseline no puede ser únicamente el commit
`9368eccd`; debe ser una captura externa exacta del estado sucio original.
La rama y ruta deben ser nuevas y comprobarse contra `git worktree list`.

No se recomienda hacer `cherry-pick`: el trabajo fuente no está confirmado y
la operación ocultaría qué partes de las 20 rutas compartidas se conservaron.

## Orden incremental propuesto

### Lote 0 — Preflight y decisión de baseline

- Comparar rama, HEAD, status y hashes de ambos worktrees.
- Registrar el manifest del original y verificar que incluye las 39 rutas.
- Confirmar la lista cerrada de archivos que el propietario sí desea integrar.
- Detenerse si aparece una ruta o hash inesperado.

### Lote 1 — Contratos y documentación AI

Aplicar primero los contratos puros, validadores, planner y tests que no
mutan `Project`. Revisar manualmente `aiDirectorContracts.ts`,
`aiDirectorValidation.ts`, `aiDirectorPlanner.ts` y sus pruebas. La aceptación
es que el parser determinista siga funcionando offline y que un plan no cambie
el proyecto antes de una revisión humana.

### Lote 2 — Orquestación de assets y narración

Integrar los adaptadores de assets, audio y Local AI solo después de verificar
las políticas existentes de `mediaStorage`, `projectPersistence` y
`localAi.ts`. No reemplazar el almacenamiento del original ni aceptar un WAV
silencioso. El flujo debe fallar de forma explícita si Kokoro no está
disponible.

### Lote 3 — Schema, store e historial

Revisar en conjunto `src/types/project.ts`, `src/lib/projectSchema.ts`,
`src/store/useStudioStore.ts`, `src/store/useStudioStore.test.ts` y
`docs/PROJECT_SCHEMA.md`. Preservar la compatibilidad `0.4.0`, IDs, referencias
`media://`, escenas, audio, subtítulos e historial. Este es el lote de mayor
riesgo de pérdida de datos y requiere pruebas de guardado/recarga y undo/redo.

### Lote 4 — Editor y composición

Resolver de forma manual los conflictos en `EditorView`, `Timeline`,
`Inspector`, `SceneSvg`, `PreviewCanvas`, `styles.css` y componentes AI. La
geometría D6B.7 debe entrar como unidad: `compositionGeometry.ts`,
`SceneSvg`, `PreviewCanvas`, `precision.ts` y la composición Remotion no deben
quedar en estados mixtos.

### Lote 5 — Render y validación

Aplicar `scripts/render-project.mjs` y el servidor de exportación solamente
cuando la fuente de verdad del proyecto ya pase typecheck y unitarias. Ejecutar
renders reales en las tres relaciones de aspecto, FFprobe, decodificación,
audio no silencioso, frames representativos y la comparación preview/render.

### Lote 6 — E2E y decisión

Ejecutar Vitest, typecheck, build, E2E específico y E2E completo. El caso
Kokoro debe ejecutarse con la precondición explícita del servicio local; no se
debe habilitar el botón mediante un mock que simule audio real.

## Conflictos conocidos

Todas estas rutas son compartidas y hash-diferentes: `package.json`,
`docs/PROJECT_SCHEMA.md`, `scripts/render-project.mjs`, `DirectorView.tsx`,
`EditorView.tsx`, `Inspector.tsx`, `PreviewCanvas.tsx`, `SceneSvg.tsx`,
`StudioApp.tsx`, `Timeline.tsx`, `mediaTimeline.ts`,
`mediaTimeline.test.ts`, `precision.ts`, `precision.test.ts`,
`projectSchema.ts`, `useStudioStore.ts`, `useStudioStore.test.ts`,
`styles.css`, `project.ts` y `PolihumanosComposition.tsx`.

El original tiene además cambios propios en `package-lock.json`,
`src/lib/projectPersistence.ts` y el módulo Travel Map. Esos archivos deben
quedar fuera de cualquier aplicación automática proveniente del aislado hasta
que se inspeccione su contenido y dependencia.

## Matriz mínima de validación post-lote

| Lote | Pruebas mínimas |
| --- | --- |
| 1 | Vitest de contratos/planner; typecheck |
| 2 | pruebas de estados de provider, audio no silencioso y E2E offline |
| 3 | schema legacy, persistencia, IDs, historial, recarga |
| 4 | edición manual, presets, geometría 9:16/16:9/1:1, Recording Studio |
| 5 | build, render MP4, FFprobe, decode, audio y frames |
| 6 | suite completa Chromium, paridad 46/46 o equivalente, revisión humana |

## Rollback

- Si falla el preflight: no se escribe nada; se conserva el original y se
  invalida el entorno de integración.
- Si falla un lote: se detiene el flujo y se conserva el worktree para
  inspección. No se ejecutan `reset`, `clean` o `stash` sobre el original.
- La recuperación debe restaurar únicamente el worktree de integración desde
  su manifest externo o eliminarlo solo con una autorización de operación
  destructiva específica. Nunca se sobrescribe el original para “resolver” un
  conflicto.
- Los MP4 y evidencias previas son inmutables; los nuevos renders van a una
  carpeta `output` con nombre de ejecución distinto.
- Solo después de una revisión satisfactoria se puede solicitar autorización
  separada para commit e incorporación al proyecto principal.

## Criterio de integración segura

La integración no estará READY hasta que: (a) el original tenga un manifest
verificable, (b) los conflictos de las 20 rutas estén resueltos manualmente,
(c) Travel Map y `projectPersistence` sobrevivan, (d) las pruebas pasen, (e)
Kokoro tenga estado explícito y (f) el usuario apruebe el paquete audiovisual.

