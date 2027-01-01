# AI Director — Paridad Preview/Render

## Regla compartida

La previsualización y Remotion comparten:

- `src/components/SceneSvg.tsx` para composición de escenas, elementos, transformaciones y subtítulos.
- `src/video/PolihumanosComposition.tsx` para el composition de Remotion.
- `sceneTransitionFrame` para transiciones de escena y tiempos por frame.
- `mediaSourceStart`, `mediaSourceEnd`, `mediaSpeed` y `mediaTimeline.ts` para límites y velocidad de media.
- `activeMediaTransition` para transiciones entre clips multimedia.
- `audioFadeGainAt` para fundidos y mezcla de audio.

No se añadió un cálculo alternativo de tiempos para el render.

## Evidencia automática

- La E2E `e2e/ai-director-preview-readiness.spec.ts` materializa una propuesta y comprueba en la interfaz `1080×1920`, el canvas visible y el subtítulo completo.
- El script `scripts/d6b5-validation.mjs` usa el mismo proyecto materializado, exporta frames en 0 s, mitad y final, y registra el calendario de escenas en `validation-result.json`.
- FFprobe confirma que la resolución y FPS del MP4 coinciden con el proyecto.
- FFmpeg decodifica el archivo completo con código 0.
- Video Understanding inspeccionó frames del inicio, transición y contenido de ambos MP4. El primer frame oscuro corresponde al `fade` de entrada; después aparecen los SVG de cada escena y los subtítulos.

## Evidencia visual

Cada caso contiene:

- `frame-1.png`, `frame-2.png`, `frame-3.png`.
- `contact-sheet.svg`, una hoja de contacto determinista que incrusta esos frames.
- `ffprobe.json` y `decode.log`.

La build local de FFmpeg no incluye los filtros `fps`, `tile` ni `hstack`; por eso la hoja de contacto se genera como SVG a partir de los PNG ya extraídos, sin instalar herramientas.

## Límite de la afirmación

La paridad verificada es estructural y temporal: mismo `Project`, mismos componentes de escena y mismas funciones de frame. No se capturó una imagen de `PreviewCanvas` en navegador para comparar píxel por píxel con el MP4. La aceptación cinematográfica/perceptual final requiere revisión humana del usuario.

