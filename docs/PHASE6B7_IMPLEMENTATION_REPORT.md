# Phase D6B.7 — Informe de implementación

## Alcance

Se corrigió la representación multi-aspect-ratio del preview y del render de Remotion en el worktree aislado `D:\POLIHUMANOS_IA-worktrees\studio-ai-video-mvp`, rama `feature/studio-ai-video-mvp`, baseline `9368eccd69f0f08aae41ae5c7cfcc80110e5811a`.

No se modificó el repositorio original `D:\POLIHUMANOS_IA`, no se creó commit, no se instalaron dependencias y no se inició Phase 7.

Antes de editar se creó el checkpoint externo:

- Ruta: `D:\POLIHUMANOS_IA-phase6b7-baseline-d6b6-20261229-220224`
- Manifiesto: `phase6b7-baseline-manifest.json`
- SHA-256 del manifiesto: `A91CABC48BA973966349F3AB990E128BD4D3020B7982375C4964B78A16FADFB4`
- Cobertura: 110 rutas sucias del estado D6B6, con hashes y tamaños.

## Causa raíz confirmada

El preview conservaba un lienzo CSS fijo `9 / 16` y `SceneSvg` utilizaba `viewBox="0 0 100 178"` sin vincularlo a `Project.resolution`. Remotion, en cambio, sí creaba composiciones con la resolución real del proyecto. El resultado era correcto para vertical por casualidad, pero no para horizontal ni cuadrado.

También se confirmó una diferencia secundaria de capas: `SceneSvg` recibía `renderMediaLayers={false}`, pero esa propiedad no se aplicaba. En el navegador el vídeo se dibujaba dentro del SVG; en Remotion `ProjectMedia` quedaba detrás del fondo SVG opaco. La discrepancia se hizo visible en el fixture cuadrado durante el subtítulo de 2,5 s.

## Implementación

### Geometría común

Se añadió `src/lib/compositionGeometry.ts` como único contrato geométrico para:

- resolución efectiva del proyecto;
- coordenadas lógicas heredadas de 100 × 178;
- transformación `contain` hacia el canvas real;
- conversión lógica ↔ canvas para elementos y puntero;
- ajuste del canvas al viewport;
- etiqueta de aspecto.

La geometría conserva las coordenadas lógicas de proyectos 0.4.0 y añade letterboxing determinista cuando el formato no es vertical. No se deforman elementos ni se reescriben los medios.

### Preview e interacción

- `SceneSvg.tsx` usa `viewBox` dinámico de la resolución del proyecto y `preserveAspectRatio="xMidYMid meet"`.
- El contenido legacy se mantiene dentro de la transformación lógica compartida.
- `PreviewCanvas.tsx` calcula el tamaño disponible del visor mediante `ResizeObserver`, aplica la relación real y publica `data-canvas-resolution`.
- La interacción del puntero usa la misma transformación que el dibujo (`screenToLogicalPoint` / `screenDeltaToScene`).
- `AIVideoStudio.tsx` pasa la resolución activa al preview.
- La etiqueta de resolución es informativa y no intercepta clics (`pointer-events: none`).

### Remotion

- `PolihumanosComposition.tsx` pasa la resolución a `SceneSvg` y `ProjectMedia`.
- Las capas multimedia convierten sus rectángulos lógicos mediante `logicalToCanvasRect`.
- `renderMediaLayers={false}` ahora omite las capas multimedia dentro de `SceneSvg`.
- `ProjectMedia` se coloca como capa explícita: debajo del SVG cuando reemplaza el fondo y encima cuando es un medio independiente. Así el fixture y la preview muestran el vídeo en el mismo momento.
- `scripts/render-project.mjs` acepta opcionalmente `POLIHUMANOS_RENDER_CONCURRENCY`; el valor por defecto del pipeline no cambia. Se usó `1` para obtener renders reproducibles en este entorno.

### Pruebas añadidas

- `src/lib/compositionGeometry.test.ts`: resolución, round-trip lógico/canvas, rectángulos, viewport y etiquetas.
- `src/lib/precision.test.ts`: interacción sobre canvas horizontal.
- `e2e/d6b7-aspect-ratio.spec.ts`: vertical, horizontal y cuadrado; ratio del visor, `viewBox`, resolución e interacción persistida.

## Validación ejecutada

| Validación | Resultado |
|---|---:|
| `npm.cmd run typecheck` | PASS |
| `npm.cmd test` | 33 archivos / 157 pruebas PASS |
| `npm.cmd run build` | PASS; 1 advertencia existente de chunk > 500 kB |
| E2E D6B.7 | 3/3 PASS |
| E2E Chromium completo | 27/28 PASS; 1 fallo Kokoro preexistente |
| Render Remotion real de los 3 proyectos | PASS |
| FFprobe | 3/3 con H.264 + AAC y resolución esperada |
| Decodificación completa | 3/3, código 0 |
| Escaneo de frames representativos | sin frames `blackLike` inesperados |
| Paridad preview/render | **46/46 PASS** |
| `git diff --check` | PASS; solo warnings de conversión LF/CRLF de archivos preexistentes |

## Renders finales

Artefactos: `output/phase6b7-acceptance-final3/`.

| Caso | MP4 | Tamaño | SHA-256 | Duración FFprobe | Video | Audio |
|---|---|---:|---|---:|---|---|
| `spanish-vertical-1080x1920` | `spanish-vertical-1080x1920.mp4` | 1,740,200 B | `40740AD5822A50F646D0F35FEB0671DF1D89E85F9E65EBDB0C4401939775D210` | 30.187 s | 1080×1920 H.264, 30 fps | AAC, 48 kHz, 2 ch |
| `english-landscape-1920x1080` | `english-landscape-1920x1080.mp4` | 2,418,055 B | `060EDFAC68F162D7D182D6ABF2D8E8E09DE7787061188462048CEF40AD41D719` | 47.317 s | 1920×1080 H.264, 30 fps | AAC, 48 kHz, 2 ch |
| `square-education-1080x1080` | `square-education-1080x1080.mp4` | 1,126,039 B | `ED0253EDB51F0DBBE3FD5DA0895559DA15C0F10AD316427DDBBA17996370B199` | 20.587 s | 1080×1080 H.264, 30 fps | AAC, 48 kHz, 2 ch |

Los tres `decode.log` están vacíos, con código de decodificación 0 registrado por el pipeline.

## Estado de aceptación

La corrección de geometría y la paridad automática de los tres formatos están **PASS**. La aceptación perceptual humana sigue pendiente.

El E2E restante falla en `e2e/ai-video-studio.spec.ts:31` porque el botón `Preescuchar voz` permanece deshabilitado. Es el bloqueo Kokoro local ya reportado en D6B6; no fue ocultado ni modificado en D6B.7.

`blackdetect` no está disponible en el FFmpeg empaquetado por Remotion. El escaneo realizado cubre todos los frames representativos generados por el fixture, no cada frame del MP4. La revisión humana debe comprobar además encuadres, texto, transiciones y audio.

No se considera una validación de dispositivos físicos ni una aprobación de publicación.

