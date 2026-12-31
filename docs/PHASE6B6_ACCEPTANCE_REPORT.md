# Phase D6B.6 — Informe de aceptación audiovisual

Fecha de ejecución: 2026-12-30  
Worktree: D:\POLIHUMANOS_IA-worktrees\studio-ai-video-mvp  
Rama: feature/studio-ai-video-mvp  
HEAD protegido: 9368eccd69f0f08aae41ae5c7cfcc80110e5811a

## Decisión

**PARTIAL / BLOCKED para release audiovisual. PENDING HUMAN REVIEW.**

El flujo local Director IA → propuesta determinista → manifiesto multimedia → aprobación explícita → Project editable → PreviewCanvas → Remotion → MP4 verificable funciona técnicamente en los tres casos. La aceptación no puede declararse completa porque la captura real del preview demuestra una divergencia de relación de aspecto en horizontal y cuadrado, y porque la preescucha Kokoro continúa bloqueada cuando el servicio/modelo no está disponible.

No se implementó una corrección de producción en D6B.6. El objetivo de esta fase era aceptar o bloquear con evidencia.

## Casos generados

| Caso | Formato | Duración del proyecto | Duración MP4 | Resolución/FPS | Audio |
|---|---|---:|---:|---|---|
| spanish-vertical-1080x1920 | español, vertical | 30.150 s | 30.187 s | 1080×1920, 30 fps | AAC, no silencioso |
| english-landscape-1920x1080 | inglés, horizontal | 47.283 s | 47.317 s | 1920×1080, 30 fps | AAC, no silencioso |
| square-education-1080x1080 | educativo, cuadrado | 20.567 s | 20.587 s | 1080×1080, 30 fps | AAC, no silencioso |

El audio de los casos es material local pregrabado autorizado para prueba. No se afirma que el archivo utilizado para el caso inglés sea una narración inglesa verificada por escucha. El ambience del caso horizontal es un fixture local de mezcla, no una pista ambiental editorial final.

## Validación automática

- Vitest: **151/151 PASS**, 32 archivos.
- Typecheck: **PASS**.
- Build: **PASS**.
- Chromium E2E: **24/25 PASS**.
- FFprobe: **PASS** en los tres MP4.
- Decodificación completa de audio y video: **exit code 0** en los tres MP4.
- RMS de audio: -27.90 dB, -27.78 dB y -27.96 dB.
- Picos: -9.28 dB, -8.61 dB y -9.29 dB; no se observó clipping digital por nivel.
- Scan de frames representativos: 46 frames revisados por luminancia; ningún frame fue clasificado como negro total.
- git diff --check: **PASS**; Git mantiene avisos CRLF preexistentes en Timeline.tsx y mediaTimeline.ts.
- No se solicitaron permisos físicos ni servicios externos durante la generación.

El filtro blackdetect no está incluido en el FFmpeg local de Remotion. El resultado de ausencia de frames negros es, por tanto, un muestreo determinista de frames representativos, no un análisis frame a frame completo.

## Artefactos

Ruta: D:\POLIHUMANOS_IA-worktrees\studio-ai-video-mvp\output\phase6b6-acceptance-final3

| MP4 | Tamaño | SHA-256 |
|---|---:|---|
| spanish-vertical-1080x1920/spanish-vertical-1080x1920.mp4 | 1,683,277 bytes | 80C4CD8EA799AEE242FD95F276FC4F0DBD0C898CC1C5BE99BD14AAA7977FCE11 |
| english-landscape-1920x1080/english-landscape-1920x1080.mp4 | 2,241,112 bytes | C3D583B95E7593E9E590C798A90D71F6E68E8F176BC0AB299CD83AB64FE92BF8 |
| square-education-1080x1080/square-education-1080x1080.mp4 | 1,038,284 bytes | B9EED700DBA06EE93F40F28E539EC4C2D74EC6A1DC58BE1E1FC894C76B7E66FA |

Cada caso contiene el Project JSON, propuesta, manifiesto, plan de materialización, snapshot de render, FFprobe, log de decodificación, análisis de audio, frames y contact sheet. La captura de preview y las métricas están en preview-render-parity-v4.json.

## Estado de la edición

El script de aceptación comprobó sobre una copia del Project:

- mover un clip;
- recortar el final;
- dividirlo en dos rangos contiguos;
- conservar el mismo assetId;
- serializar y recuperar el proyecto;
- no mutar el proyecto fuente.

La prueba unitaria D6B.6 cubre las mismas invariantes. Los E2E existentes cubren materialización con aprobación, edición de timeline, audio, subtítulos, transiciones, persistencia local y regresiones del Recording Studio.

## Fallos y bloqueos

1. **BUG confirmado — paridad de formato del PreviewCanvas.** Vertical: 14/14 muestras dentro del umbral RGB. Horizontal: 7/18. Cuadrado: 8/14. La causa visible en código es que PreviewCanvas fuerza aspect-ratio 9/16 y SceneSvg mantiene viewBox 100×178, mientras Remotion renderiza la resolución del Project. Se requieren cambios de composición/estilos fuera del alcance de esta fase.
2. **BLOCKED — Kokoro offline.** La prueba completa conserva el fallo esperado de e2e/ai-video-studio.spec.ts:31 porque el botón Preescuchar voz permanece deshabilitado sin Local AI/modelo.
3. **PENDING HUMAN REVIEW.** No se evaluaron naturalidad, inteligibilidad, mezcla perceptual, legibilidad editorial ni aceptación de contenido por una persona.
4. La búsqueda de referencia confirmó que polihumanos-video-source.zip y Polihumanos_Studio_Anexo_02_Palabras_Que_Despiertan.md no están disponibles en las rutas autorizadas.

## Integridad y protección

El proyecto original D:\POLIHUMANOS_IA permaneció en la rama feature/v0.2-graphics-editor-pro, HEAD 9368eccd... y con sus 39 cambios previos. El worktree aislado conservó sus 99 cambios iniciales; D6B.6 añadió únicamente scripts de evidencia, una prueba unitaria y esta documentación. No hubo commit, merge, reset, stash, clean, push, despliegue ni instalación.


