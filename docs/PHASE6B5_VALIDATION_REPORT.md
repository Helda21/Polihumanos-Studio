# Phase D6B.5 — Informe de validación audiovisual

## Resultado técnico

**PASS técnico acotado / GO condicional para D6B.6.** Se produjeron dos MP4 reales a partir del flujo del Director IA y se verificaron con FFprobe, decodificación completa, análisis de audio y revisión visual de frames. La aceptación perceptual definitiva sigue pendiente de revisión humana.

## Artefactos

Directorio final:

`D:\POLIHUMANOS_IA-worktrees\studio-ai-video-mvp\output\phase6b5-validation-final4`

| MP4 | Tamaño | SHA-256 | FFprobe |
|---|---:|---|---|
| `vertical-1080x1920/vertical-1080x1920.mp4` | 1,773,261 bytes | `b9b54e33de4bb9b4ac68bb21db4b320358398933b8578b36303969fd023c66f0` | 1080×1920, 30/1, H.264, AAC |
| `landscape-1920x1080/landscape-1920x1080.mp4` | 1,050,361 bytes | `3f7b1993c165d784101072daa670374b38087d82f3cb1c6e183b3022a0e02d17` | 1920×1080, 30/1, H.264, AAC |

## Audio

| Caso | Duración analizada | RMS | RMS dB | Peak dB | Ratio no silencioso | Silencioso |
|---|---:|---:|---:|---:|---:|---|
| Vertical | 32.2347 s | 0.04045 | −27.86 dB | −9.26 dB | 0.8526 | No |
| Horizontal | 21.8453 s | 0.04166 | −27.61 dB | −9.79 dB | 0.8420 | No |

La presencia de audio no se concluyó únicamente por la existencia de AAC: el análisis RMS y la decodificación PCM confirmaron señal no silenciosa. No se declara sincronización palabra-audio verificada; los subtítulos del fixture son de base estimada.

Los picos medidos quedaron por debajo de −9 dBFS en ambos archivos; no aparece clipping digital en esta comprobación de nivel. Esto no reemplaza una escucha humana de distorsión, ruido o naturalidad.

## Pruebas

- Vitest completo: **148/148 PASS**, 31 archivos.
- TypeScript: **PASS** (`npm.cmd run typecheck`).
- Build: **PASS** (`npm.cmd run build`).
- E2E D6B.5: **1/1 PASS** (`e2e/ai-director-preview-readiness.spec.ts`).
- Chromium completo: **24/25 PASS**. El único fallo es el conocido preexistente de Kokoro offline en `e2e/ai-video-studio.spec.ts:31`; no se modificó ni ocultó.
- FFprobe: **PASS** para ambos MP4.
- Decodificación completa FFmpeg: **exitCode 0** para ambos.
- `git diff --check`: **PASS**, con los avisos CRLF preexistentes de `Timeline.tsx` y `mediaTimeline.ts`.

## Revisión visual y de entorno

Se revisaron frames de inicio, punto intermedio y cierre de ambos casos. El inicio oscuro es el fundido de entrada configurado; los SVG aparecen en orden (`APERTURA`, `CONTEXTO`, `CIERRE`) y los subtítulos están visibles en los frames de contenido. No se usaron dispositivos físicos ni servicios externos.

## Estado de seguridad

- El proyecto original no fue modificado.
- No hubo commit, merge, reset, stash, clean, push ni despliegue.
- No se instalaron dependencias ni modelos.
- Los MP4 y evidencias están en `output/`, fuera del contenido confirmado.
- Las modificaciones existentes de D6B4 y anteriores se conservaron.

## Recomendación D6B.6

**GO condicional**, únicamente para la validación audiovisual de aceptación y revisión humana de los MP4. Antes de una publicación se debe resolver o aceptar explícitamente el fallo offline de preescucha Kokoro, revisar subjetivamente audio/imagen/subtítulos y, si se exige equivalencia pixel-perfect, capturar el `PreviewCanvas` real y compararlo con frames equivalentes del render.

