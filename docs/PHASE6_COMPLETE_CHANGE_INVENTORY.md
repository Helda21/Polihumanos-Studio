# Phase 6 — Inventario completo de cambios

## Método y corte del inventario

Este inventario corresponde al estado inmediatamente anterior a la creación
de los documentos D6.8. Se obtuvo con `git status --porcelain=v1` en:

`D:\POLIHUMANOS_IA-worktrees\studio-ai-video-mvp`

Resultado: **119 rutas**, de las cuales **24** eran modificaciones (`M`) y
**95** eran archivos sin seguimiento (`??`). Los seis documentos D6.8 no forman
parte de este corte; son salidas de auditoría posteriores.

| Categoría | Total |
| --- | ---: |
| Implementación de producción | 37 |
| Pruebas | 24 |
| Scripts de validación/operación | 7 |
| Documentación | 50 |
| Configuración de proyecto | 1 |
| **Total** | **119** |

## Procedencia

El checkpoint externo previo a D6B.7 (`D:\POLIHUMANOS_IA-phase6b7-baseline-d6b6-20261229-220224`) registró 110 rutas. La comparación por hash identificó exactamente 16 rutas en el delta D6B.7:

### Delta D6B.7 verificable

Rutas que cambiaron respecto al checkpoint anterior:

- `scripts/render-project.mjs`
- `src/components/PreviewCanvas.tsx`
- `src/components/SceneSvg.tsx`
- `src/styles.css`
- `src/video/PolihumanosComposition.tsx`
- `scripts/d6b6-preview-capture.mjs`
- `src/components/AIVideoStudio.tsx`

Rutas nuevas en ese delta:

- `src/lib/precision.test.ts`
- `src/lib/precision.ts`
- `docs/MULTI_ASPECT_RATIO_RENDERING_ARCHITECTURE.md`
- `docs/PHASE6B7_IMPLEMENTATION_REPORT.md`
- `docs/PHASE6B7_REGRESSION_REPORT.md`
- `docs/PHASE6B7_VISUAL_PARITY_REPORT.md`
- `e2e/d6b7-aspect-ratio.spec.ts`
- `src/lib/compositionGeometry.test.ts`
- `src/lib/compositionGeometry.ts`

Las otras 103 rutas ya estaban en el estado sucio anterior. Los informes de
Phase 6 describen su evolución, pero al no existir commits intermedios ni un
checkpoint por fase no es posible demostrar atribución exacta de cada línea a
Phase 6A, 6B.1, 6B.2, 6B.3, 6B.4, 6B.5 o 6B.6. Se conserva la distinción
histórica de los informes y se evita afirmar una procedencia que Git no puede
probar.

## Implementación de producción — 37 rutas

### Modificaciones existentes (`M`)

- `src/components/AssetLibrary.tsx`
- `src/components/AudioTransport.tsx`
- `src/components/DirectorView.tsx`
- `src/components/EditorView.tsx`
- `src/components/Inspector.tsx`
- `src/components/PreviewCanvas.tsx`
- `src/components/SceneSvg.tsx`
- `src/components/StudioApp.tsx`
- `src/components/Timeline.tsx`
- `src/data/library.ts`
- `src/lib/mediaTimeline.ts`
- `src/lib/projectSchema.ts`
- `src/store/useStudioStore.ts`
- `src/styles.css`
- `src/types/project.ts`
- `src/video/PolihumanosComposition.tsx`
- `src/lib/precision.ts`

### Implementación nueva sin seguimiento (`??`)

- `src/components/AIVideoStudio.tsx`
- `src/components/DirectorMaterializationPanel.tsx`
- `src/components/DirectorMultimediaPanel.tsx`
- `src/components/DirectorPlanningPanel.tsx`
- `src/components/EditorMediaLibrary.tsx`
- `src/lib/aiDirectorAdapter.ts`
- `src/lib/aiDirectorAssetOrchestration.ts`
- `src/lib/aiDirectorContracts.ts`
- `src/lib/aiDirectorPlanner.ts`
- `src/lib/aiDirectorTimelineAdapter.ts`
- `src/lib/aiDirectorValidation.ts`
- `src/lib/aiVideoPlan.ts`
- `src/lib/audioTimeline.ts`
- `src/lib/browserFiles.ts`
- `src/lib/compositionGeometry.ts`
- `src/lib/mediaTransitions.ts`
- `src/lib/projectRenderReadiness.ts`
- `src/lib/sceneTransitions.ts`
- `src/lib/subtitleTiming.ts`
- `src/lib/ttsNaturalness.ts`

La implementación no constituye un segundo editor: usa `useStudioStore`, el
modelo `Project`, `SceneSvg`, `PreviewCanvas`, `PolihumanosComposition` y el
script de render existente. La principal frontera de riesgo es que los
adaptadores AI todavía se encuentran sin commit y deben integrarse con una
política explícita de preservación del contenido existente.

## Pruebas — 24 rutas

- `e2e/studio.spec.ts`
- `e2e/ai-director-assets.spec.ts`
- `e2e/ai-director-materialization.spec.ts`
- `e2e/ai-director-planning.spec.ts`
- `e2e/ai-director-preview-readiness.spec.ts`
- `e2e/ai-video-studio.spec.ts`
- `e2e/d6b7-aspect-ratio.spec.ts`
- `src/lib/precision.test.ts`
- `src/store/useStudioStore.test.ts`
- `src/lib/aiDirectorAdapter.test.ts`
- `src/lib/aiDirectorAssetOrchestration.test.ts`
- `src/lib/aiDirectorContracts.test.ts`
- `src/lib/aiDirectorPlanner.test.ts`
- `src/lib/aiDirectorTimelineAdapter.test.ts`
- `src/lib/aiVideoPlan.test.ts`
- `src/lib/audioTimeline.test.ts`
- `src/lib/compositionGeometry.test.ts`
- `src/lib/d6b6Acceptance.test.ts`
- `src/lib/mediaTimeline.test.ts`
- `src/lib/mediaTransitions.test.ts`
- `src/lib/projectRenderReadiness.test.ts`
- `src/lib/sceneTransitions.test.ts`
- `src/lib/subtitleTiming.test.ts`
- `src/lib/ttsNaturalness.test.ts`

Incluyen pruebas unitarias de contratos, planificación, materialización,
timeline, audio, subtítulos, transiciones, readiness y geometría; y E2E de
Director, AI Video Studio, editor y formatos. El E2E Kokoro requiere el
servicio local activo y permanece bloqueado en el entorno auditado.

## Scripts de validación y operación — 7 rutas

- `scripts/render-project.mjs`
- `scripts/studio.mjs`
- `scripts/ai-video-export-server.mjs`
- `scripts/d6b5-validation.mjs`
- `scripts/d6b6-acceptance.mjs`
- `scripts/d6b6-frame-audit.mjs`
- `scripts/d6b6-preview-capture.mjs`

Los scripts D6B6/D6B7 generan evidencia en `output/`; no convierten esa salida
en código versionado. `render-project.mjs` sigue siendo el pipeline Remotion
compartido y D6B7 añadió solo la opción controlada de concurrencia.

## Documentación — 50 rutas

- `docs/PROJECT_SCHEMA.md`
- `docs/AI_DIRECTOR_ASSET_ORCHESTRATION.md`
- `docs/AI_DIRECTOR_CONTRACTS.md`
- `docs/AI_DIRECTOR_CURRENT_STATE.md`
- `docs/AI_DIRECTOR_DETERMINISTIC_ADAPTER.md`
- `docs/AI_DIRECTOR_END_TO_END_VALIDATION.md`
- `docs/AI_DIRECTOR_INTEGRATION_ARCHITECTURE.md`
- `docs/AI_DIRECTOR_KNOWN_LIMITATIONS.md`
- `docs/AI_DIRECTOR_MATERIALIZATION_WORKFLOW.md`
- `docs/AI_DIRECTOR_MULTIMEDIA_MANIFEST.md`
- `docs/AI_DIRECTOR_NARRATION_AND_SUBTITLES.md`
- `docs/AI_DIRECTOR_PLANNING_ENGINE.md`
- `docs/AI_DIRECTOR_PREVIEW_RENDER_PARITY.md`
- `docs/AI_DIRECTOR_RENDERING_INTEGRATION.md`
- `docs/AI_DIRECTOR_REVIEW_WORKFLOW.md`
- `docs/AI_DIRECTOR_TARGET_WORKFLOW.md`
- `docs/AI_DIRECTOR_TIMELINE_ADAPTER.md`
- `docs/AI_DIRECTOR_VISUAL_PARITY_REPORT.md`
- `docs/AI_VIDEO_HISTORY_EP1.md`
- `docs/AI_VIDEO_HISTORY_EP1_SYNC_V2.md`
- `docs/AI_VIDEO_HISTORY_EP1_SYNC_V3.md`
- `docs/AI_VIDEO_HISTORY_EP1_SYNC_V4.md`
- `docs/AI_VIDEO_STUDIO_V3.md`
- `docs/AI_VIDEO_STUDIO_V3_1.md`
- `docs/AI_VOICE_NATURALNESS_V2.md`
- `docs/MULTI_ASPECT_RATIO_RENDERING_ARCHITECTURE.md`
- `docs/PHASE6A_ARCHITECTURE_AUDIT.md`
- `docs/PHASE6A_BASELINE_REPORT.md`
- `docs/PHASE6B0_READINESS_REPORT.md`
- `docs/PHASE6B1_IMPLEMENTATION_REPORT.md`
- `docs/PHASE6B1_VALIDATION_REPORT.md`
- `docs/PHASE6B2_IMPLEMENTATION_REPORT.md`
- `docs/PHASE6B2_VALIDATION_REPORT.md`
- `docs/PHASE6B3_IMPLEMENTATION_REPORT.md`
- `docs/PHASE6B3_VALIDATION_REPORT.md`
- `docs/PHASE6B4_IMPLEMENTATION_REPORT.md`
- `docs/PHASE6B4_VALIDATION_REPORT.md`
- `docs/PHASE6B5_IMPLEMENTATION_REPORT.md`
- `docs/PHASE6B5_VALIDATION_REPORT.md`
- `docs/PHASE6B6_ACCEPTANCE_REPORT.md`
- `docs/PHASE6B7_IMPLEMENTATION_REPORT.md`
- `docs/PHASE6B7_REGRESSION_REPORT.md`
- `docs/PHASE6B7_VISUAL_PARITY_REPORT.md`
- `docs/PHASE6B_HUMAN_ACCEPTANCE_CHECKLIST.md`
- `docs/PHASE6B_IMPLEMENTATION_PLAN.md`
- `docs/PHASE6B_IMPLEMENTATION_ROADMAP.md`
- `docs/PHASE6B_RELEASE_CANDIDATE.md`
- `docs/PHASE7_PROPOSED_ROADMAP.md`
- `docs/PROTOTYPE_COMPATIBILITY_MATRIX.md`
- `docs/REUSABLE_COMPONENTS_INVENTORY.md`

## Configuración — 1 ruta

- `package.json` — scripts locales de Studio, render y AI; dependencias ya
  instaladas. `package-lock.json` está limpio en este worktree y no forma
  parte de las 119 rutas. El `package.json` del proyecto original está sucio
  y no debe sustituirse durante una integración.

## Artefactos no versionados

Los MP4, PNG, SVG de contact sheet, JSON de proyectos, logs y manifests bajo
`output/phase6b7-acceptance-final3/` son artefactos generados e ignorados por
Git. `.venv-ai`, `node_modules`, la caché de Chromium y los modelos bajo
`%LOCALAPPDATA%\PolihumanosStudio` están fuera del inventario de código y no
deben incorporarse al repositorio.

## Riesgo de integración con el original

Ambos worktrees parten del mismo HEAD, pero tienen trabajo sucio independiente.
Hay 20 rutas compartidas, todas con hash diferente:

- `docs/PROJECT_SCHEMA.md`
- `package.json`
- `scripts/render-project.mjs`
- `src/components/DirectorView.tsx`
- `src/components/EditorView.tsx`
- `src/components/Inspector.tsx`
- `src/components/PreviewCanvas.tsx`
- `src/components/SceneSvg.tsx`
- `src/components/StudioApp.tsx`
- `src/components/Timeline.tsx`
- `src/lib/mediaTimeline.test.ts`
- `src/lib/mediaTimeline.ts`
- `src/lib/precision.test.ts`
- `src/lib/precision.ts`
- `src/lib/projectSchema.ts`
- `src/store/useStudioStore.test.ts`
- `src/store/useStudioStore.ts`
- `src/styles.css`
- `src/types/project.ts`
- `src/video/PolihumanosComposition.tsx`

El original tiene 19 rutas sucias que no aparecen en el aislado, entre ellas
`ARCHITECTURE.md`, `docs/D5_0_EDITOR_ARCHITECTURE.md`, `package-lock.json`,
`playwright.config.ts`, `src/lib/projectPersistence.ts` y todo el módulo
`TravelMapStudio`. El aislado tiene 99 rutas propias respecto de esa
comparación. Por ello, una copia global, merge o sustitución de carpetas
podría perder trabajo existente.

