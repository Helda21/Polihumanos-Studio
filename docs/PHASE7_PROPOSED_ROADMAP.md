# Phase 7 — Roadmap propuesto

Este documento es una propuesta. D6B.6 se detiene aquí y no implementa Phase 7.

## D7.1 — Geometría compartida y paridad de formatos

Objetivo: hacer que PreviewCanvas, SceneSvg y Remotion compartan la relación de aspecto del Project.

Candidatos de revisión:

- src/components/PreviewCanvas.tsx
- src/components/SceneSvg.tsx
- src/styles.css
- src/video/PolihumanosComposition.tsx
- una utilidad única de canvas/resolution si el código actual lo permite

Aceptación:

- paridad 9:16, 16:9 y 1:1;
- comparación browser/render en inicio, mitad, cierre, transición y subtítulos;
- ninguna regresión de edición, Recording Studio o proyectos 0.4.0.

## D7.2 — Kokoro local verificable

Objetivo: ejecutar la preescucha y generación real con el runtime/modelo local autorizado.

Aceptación:

- runtime local disponible;
- WAV no silencioso verificado;
- proveedor/licencia/versiones documentadas;
- E2E online supervisado;
- ninguna dependencia cloud obligatoria.

## D7.3 — QA audiovisual profunda

Objetivo: complementar el muestreo con análisis completo o una herramienta local autorizada.

Aceptación:

- decodificación completa;
- detección de frames negros, congelamientos y clipping;
- métricas de audio por intervalos;
- frames de referencia y revisión humana.

## D7.4 — Director IA editorial

Objetivo: mejorar alineación de subtítulos, revisión de guion, idioma, provenance y recursos.

Aceptación:

- fuente única para narración y subtítulos;
- alineación medida o estado explícito estimado;
- errores de idioma/asset bloquean o advierten;
- Project sigue siendo editable.

## D7.5 — Paquete de release

Solo después de cerrar D7.1–D7.4 y la lista humana:

- generar manifest de código/evidencias;
- revisar worktree y cambios ajenos;
- crear commit solo con autorización;
- no publicar ni desplegar automáticamente.


