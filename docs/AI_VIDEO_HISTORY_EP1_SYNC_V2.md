# Episodio 1 — sincronía y subtítulos V2

Estado: validación técnica interna completada, sin commit.

Worktree: `D:\POLIHUMANOS_IA-worktrees\studio-ai-video-mvp`  
Rama: `feature/studio-ai-video-mvp`  
HEAD de trabajo: `9368eccd69f0f08aae41ae5c7cfcc80110e5811a`

## Alcance

Se corrigió la sincronía del episodio «Antes de la Constitución» conservando el guion exacto, la voz local Kokoro `em_santa` y la salida vertical 1080 × 1920 a 30 fps. La referencia anterior permanece intacta en:

`output/ai-video-history-ep1/history-ep1-before-constitution.mp4`

La salida nueva está separada en:

`output/ai-video-history-ep1-sync-v2/`

## Diagnóstico y corrección

La referencia tenía 18 subtítulos con cortes que dejaban palabras o cierres aislados (`1812.`, `Neiva y Mariquita.`, `gobernarse.`). Además, el WAV local de Kokoro ya incorporaba la velocidad solicitada, mientras que el proyecto volvía a aplicar `speed: 0.97` al reproducir esa pista en Remotion. Esa doble aplicación podía estirar la narración y desalinear las escenas.

La corrección aplicada fue acotada:

- Kokoro local conserva la velocidad de generación; la pista local se reproduce a `1` en Remotion.
- El guion único genera diez bloques por frase o unidad semántica, sin resumir ni duplicar texto.
- Las duraciones se calculan a partir de las muestras reales de cada fragmento de voz.
- Los límites internos de subtítulos se ajustan al reloj de 30 fps y el último cue termina exactamente en el final del audio útil.
- Se añadieron comprobaciones de cues contiguos, texto completo, líneas máximas, duración válida y ausencia de fragmentos huérfanos.
- Las escenas históricas alternan de forma determinista entre congreso, tribunal, calle, universidad y oficina, con línea temporal, mapas y documentos esquemáticos. No se presentan como fotografías ni documentos auténticos.

No se aplicó un desplazamiento fijo al audio ni se descargaron modelos o dependencias.

## Tabla completa de subtítulos

Los tiempos están expresados en segundos y redondeados a tres decimales para lectura. El JSON conserva la precisión completa.

| # | Inicio | Fin | Texto |
|---:|---:|---:|---|
| 1 | 0.000 | 5.567 | ¿La historia constitucional de Colombia empezó con la Constitución de 1991? |
| 2 | 5.567 | 6.267 | No. |
| 3 | 6.267 | 10.500 | Para entenderla, tenemos que retroceder hasta 1811. |
| 4 | 10.500 | 17.233 | Ese año, la Provincia de Cundinamarca sancionó su propia Constitución y la reformó en 1812. |
| 5 | 17.233 | 22.833 | Antioquia y Cartagena también aprobaron sus textos constitucionales en 1812. |
| 6 | 22.833 | 28.733 | Después, en 1815, hubo constituciones provinciales en Antioquia, Neiva y Mariquita. |
| 7 | 28.733 | 35.067 | Eran documentos locales, anteriores a la Constitución republicana de Cúcuta de 1821. |
| 8 | 35.067 | 38.900 | Por eso, el comienzo de esta historia no fue un solo documento. |
| 9 | 38.900 | 43.633 | Fueron varias provincias preguntándose cómo organizar el poder y gobernarse. |
| 10 | 43.633 | 50.287 | En el próximo episodio llegaremos a 1821 y veremos qué cambió con la Constitución de Cúcuta. |

Resultado de cobertura: 703/703 caracteres del guion, 10/10 cues, sin textos duplicados, sin omisiones, máximo dos líneas y último cue hasta `50.287333 s` de audio útil.

## Evidencia multimedia

MP4 generado por el servidor de exportación Remotion:

`output/ai-video-history-ep1-sync-v2/history-ep1-sync-v2.mp4`

- Tamaño: 18,992,347 bytes.
- SHA-256: `0D6DF91F54FC5595FD44BB6CA4BB3AA376D235E877E87B51F1C78E0E900A6D57`.
- Contenedor: MP4, inicio `0.000000 s`, duración `50.581000 s`.
- Video: H.264, 1080 × 1920, 30 fps, 1517 frames, duración `50.566667 s`.
- Audio: AAC, estéreo, 48 kHz, inicio `0.000000 s`, duración `50.581000 s`.
- Decodificación completa con FFmpeg: salida `0`.
- Audio no silencioso: RMS `-27.914 dB`, pico `-8.436 dB`.

El desfase entre la duración del WAV útil (`50.287333 s`) y la del contenedor AAC (`50.581000 s`) corresponde al padding/encapsulado del codificador; no se usa para extender artificialmente el último subtítulo.

### Correlación de audio

La señal AAC decodificada se comparó con el WAV Kokoro fuente en tres puntos. Es una verificación de señal, no una sustitución de la escucha humana.

| Punto | Mejor lag | Correlación |
|---:|---:|---:|
| 1 s | 0.00 s | 0.999948 |
| 25 s | 0.00 s | 0.999947 |
| 48 s | 0.00 s | 0.999949 |

## Revisión visual

Se revisaron el inicio, los cambios de frase, Cundinamarca, Antioquia/Cartagena, el tramo medio y el cierre. También se inspeccionó el MP4 mediante el visor de vídeo en las ventanas `0–10 s`, `17–29 s` y `38.5–50.581 s`.

Evidencias locales:

- `output/ai-video-history-ep1-sync-v2/frames/01-start.png`
- `output/ai-video-history-ep1-sync-v2/frames/02-first-boundary.png`
- `output/ai-video-history-ep1-sync-v2/frames/03-cundinamarca.png`
- `output/ai-video-history-ep1-sync-v2/frames/04-antioquia.png`
- `output/ai-video-history-ep1-sync-v2/frames/05-middle.png`
- `output/ai-video-history-ep1-sync-v2/frames/06-provinces.png`
- `output/ai-video-history-ep1-sync-v2/frames/07-poder.png`
- `output/ai-video-history-ep1-sync-v2/frames/08-closing.png`
- `output/ai-video-history-ep1-sync-v2/frames/09-final.png`

No se observó el rectángulo negro de la referencia. Los oscurecimientos breves corresponden a transiciones. Poli permanece identificable, el panel de subtítulos no cubre su rostro y el cierre conserva la última frase y la fuente editorial.

## Pruebas

- Vitest dirigido (`subtitleTiming` + `aiVideoPlan`): 16/16 PASS.
- Vitest completo: 21 archivos, 77/77 PASS.
- Typecheck: PASS.
- Build: PASS; queda únicamente el aviso conocido de chunk grande de Vite.
- E2E Chromium: 14/14 PASS.
- `git diff --check`: PASS.
- `npm.cmd run render:all`: PASS (`render:clean`, `render:full`, `export:demo`, `verify:media`).
- Render histórico V2: MP4 real, FFprobe y decodificación completa PASS.

Informes verificables:

- `output/ai-video-history-ep1-sync-v2/ffprobe-sync-v2.json`
- `output/ai-video-history-ep1-sync-v2/decode-sync-v2.json`
- `output/ai-video-history-ep1-sync-v2/subtitle-alignment-sync-v2.json`
- `output/ai-video-history-ep1-sync-v2/audio-sync-correlation.json`
- `output/ai-video-history-ep1-sync-v2/sync-v2-technical-report.json`
- `output/ai-video-history-ep1-sync-v2/history-ep1-sync-v2.polihumanos-project.json`

## Limitaciones y revisión pendiente

La validación automática confirma formato, decodificación, alineación temporal y señal audible. La aceptación perceptual final de naturalidad de voz, inteligibilidad y ritmo sigue requiriendo que una persona reproduzca el MP4 y compare la referencia. La prueba E2E usa las fuentes sintéticas/locales del proyecto; no valida cámaras ni micrófonos físicos. La referencia y todos los worktrees protegidos permanecen fuera de esta modificación.
