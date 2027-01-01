# Phase 6B.2 — AI Director Planning Engine and Review Workflow

Date: 2026-12-29  
Worktree: `D:\POLIHUMANOS_IA-worktrees\studio-ai-video-mvp`  
Branch: `feature/studio-ai-video-mvp`  
HEAD: `9368eccd69f0f08aae41ae5c7cfcc80110e5811a`

## Resultado

**PASS para el alcance determinista y de revisión humana de D6B.2.** El
Director IA ahora puede convertir entradas compatibles en una propuesta
`DirectorPlanProposal` versionada, validarla y mostrarla para revisión sin
modificar el `Project`, el store, la timeline, la biblioteca multimedia ni la
persistencia.

No se conectaron proveedores generativos, no se hicieron llamadas de red, no
se descargaron modelos y no se aplicó ninguna propuesta automáticamente.

## Protección de trabajo existente

Antes de editar se verificó:

- Rama esperada: `feature/studio-ai-video-mvp`.
- HEAD esperado: `9368eccd69f0f08aae41ae5c7cfcc80110e5811a`.
- Estado inicial: 66 rutas modificadas o sin seguimiento.
- Proyecto original no modificado.

Checkpoint externo creado antes de la implementación:

`D:\POLIHUMANOS_IA-phase6b2-baseline-6b2-20261229`

Manifest:

`D:\POLIHUMANOS_IA-phase6b2-baseline-6b2-20261229\phase6b2-baseline-manifest.json`

Manifest SHA-256:

`12C87F5AD2A2281B4ABFD5FA879AA6864041F2B6372A8886FB761BFF3C73282B`

El checkpoint contiene las 66 rutas de entrada y la verificación inicial fue
`66/66`, con cero discrepancias de tamaño o SHA-256.

## Archivos de esta fase

### Runtime y UI

- `src/lib/aiDirectorPlanner.ts`
- `src/components/DirectorPlanningPanel.tsx`
- `src/lib/aiDirectorContracts.ts` — extensión compatible con metadatos
  narrativos, dirección visual, cámara y propuestas externas.
- `src/lib/aiDirectorAdapter.ts` — propaga la configuración de planificación
  sin cambiar el parser determinista existente.
- `src/components/StudioApp.tsx` — monta el panel dentro de Director IA.
- `src/styles.css` — estilos aislados del panel y de la revisión.

### Pruebas

- `src/lib/aiDirectorPlanner.test.ts`
- `e2e/ai-director-planning.spec.ts`

### Documentación

- `docs/AI_DIRECTOR_PLANNING_ENGINE.md`
- `docs/AI_DIRECTOR_REVIEW_WORKFLOW.md`
- `docs/PHASE6B2_VALIDATION_REPORT.md`

## Funcionalidad implementada

1. Modo de guion estructurado, reutilizando `parseStructuredScript`.
2. Modo de prompt compatible con AI Video Studio, reutilizando
   `parseAIVideoPrompt`.
3. Modo de propuesta externa, con `validateDirectorProposal` y sin importar el
   JSON al proyecto.
4. Modo de brief creativo libre. Sin un adaptador generativo aprobado queda en
   `awaiting-provider`; no inventa escenas, diálogos, hechos ni assets.
5. Estados explícitos: edición, planificación, espera de proveedor, revisión
   humana, validación fallida y cancelación.
6. Preservación literal de la entrada original.
7. Configuración de idioma, duración, formato, resolución, FPS, formato
   narrativo y dirección visual.
8. Revisión de escenas, tiempos, cámara, dirección visual, assets pendientes,
   provenance y advertencias.
9. Controlador que descarta resultados asíncronos obsoletos y permite cancelar.
10. La revisión no tiene una acción de aplicación; la transacción al `Project`
    queda deliberadamente fuera de D6B.2.

## Compatibilidad

La propuesta continúa separada del esquema persistido `Project` `0.4.0`. No se
creó un editor, timeline, renderer o sistema de assets alternativo. La
planificación usa los adaptadores y contratos de D6B.1 y mantiene disponibles
los flujos anteriores de Director IA y AI Video Studio.

## Limitaciones

- No hay proveedor generativo conectado en esta fase.
- La preescucha Kokoro continúa dependiendo de Local AI Engine online.
- No se aplica todavía una propuesta aceptada al proyecto; esa operación
  pertenece al incremento transaccional posterior.
- La alineación de voz sigue siendo la capacidad existente de frase, no una
  alineación palabra por palabra.
