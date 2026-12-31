# AI Director — Validación end-to-end D6B.6

## Flujo probado

Los tres casos fueron construidos por el flujo existente, no por un MP4 plano:

1. Adaptador determinista de guion estructurado.
2. Validación de DirectorPlanProposal.
3. Catálogo local de assets.
4. Multimedia manifest con asignaciones de recursos.
5. MaterializationPlan.
6. Aprobación explícita creada para el plan.
7. Aplicación a un Project nativo editable.
8. Snapshot con media:// y archivos locales materializados.
9. Render mediante scripts/render-project.mjs y Remotion.
10. FFprobe, decodificación, audio RMS, frames y contact sheet.
11. Captura del SVG real de PreviewCanvas con Playwright.
12. Comparación contra un frame Remotion en el mismo tiempo efectivo.

Archivos responsables reutilizados:

- src/lib/aiDirectorAdapter.ts
- src/lib/aiDirectorValidation.ts
- src/lib/aiDirectorAssetOrchestration.ts
- src/lib/aiDirectorTimelineAdapter.ts
- src/lib/projectSchema.ts
- src/components/PreviewCanvas.tsx
- src/components/SceneSvg.tsx
- src/video/PolihumanosComposition.tsx
- scripts/render-project.mjs

## Proyectos de aceptación

A. Spanish vertical: “Palabras que despiertan”, 1080×1920, 30 fps, 30.150 s. Incluye tres escenas, narración local, subtítulos de frase y transiciones.

B. English landscape: “Poli Stories”, 1920×1080, 30 fps, 47.283 s. Incluye cuatro escenas, subtítulos, transiciones y un track ambience fixture con ducking/volumen reducido.

C. Square education: “Aprender para participar”, 1080×1080, 30 fps, 20.567 s. Incluye tres escenas, narración local, subtítulos y transiciones.

Los proyectos y sus planes quedan en output/phase6b6-acceptance-final3/<caso>/.

## Edición y persistencia

La comprobación automatizada ejecutó move → trim → split → JSON save/reload sobre una copia de cada Project. La prueba verificó:

- rangos de fuente dentro de la duración del asset;
- continuidad entre sourceEnd y sourceStart tras split;
- mismo assetId en ambos segmentos;
- referencias multimedia conservadas;
- fuente original sin mutación;
- recuperación byte-estructural del JSON.

La suite existente y E2E aportan cobertura adicional de selección, modificación de timeline, audio, subtítulos, transiciones, materialización y persistencia local. No se hizo una aceptación humana de cada operación.

## Casos de fallo revisados

El código y las pruebas existentes cubren o bloquean explícitamente:

- asset requerido ausente;
- propuesta inválida;
- plan stale;
- aprobación ausente o incorrecta;
- materialización duplicada;
- audio silencioso;
- rango de media inválido;
- renderer no disponible;
- proveedor Local AI offline;
- cancelación/reintento del flujo de generación;
- importación y persistencia de referencias media://.

D6B.6 no añadió una nueva UI de recuperación. No se falseó ningún caso para obtener PASS.

## Resultado

**PASS técnico del pipeline de materialización y render.**  
**PARTIAL en aceptación audiovisual.**  
**BLOCKED para paridad de PreviewCanvas en horizontal/cuadrado.**  
**PENDING HUMAN REVIEW para calidad perceptual y decisión editorial.**


