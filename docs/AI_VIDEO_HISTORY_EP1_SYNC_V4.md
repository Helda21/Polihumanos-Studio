# AI Video Studio — Episodio 1 V4

## Cambio solicitado

La escena correspondiente a:

> «Fueron varias provincias preguntándose cómo organizar el poder y gobernarse.»

ya no utiliza la gráfica genérica de barras. Ahora usa el objeto editable `power`, un esquema conceptual de tres partes:

- Ejecutivo
- Judicial
- Legislativo

El gráfico se dibuja con `PowerOrganizationSvg` y mantiene a Poli, la línea temporal y los subtítulos como capas independientes. Los marcadores provinciales genéricos se omiten únicamente en esta escena para no cubrir la leyenda. No se muestra ninguna banda de aviso sobre el video.

La ilustración es explicativa: no representa una fuente histórica original ni afirma que las constituciones provinciales de 1815 tuvieran exactamente esta distribución institucional.

## Evidencia del render

- MP4: `output/ai-video-history-ep1-sync-v4/history-ep1-sync-v4.mp4`
- SHA-256: `F24AD7CCB46BDC0B8C02EDF8B28E50B901A822125A9BE36A6FB4061974115E08`
- Resolución: 1080 × 1920
- FPS: 30
- Fotogramas: 1517
- Duración de video: 50.566667 s
- Duración del contenedor: 50.581 s
- Audio: AAC, estéreo, 48 kHz
- Decodificación FFmpeg completa: PASS, stderr vacío
- RMS de audio: -27.91 dB; pico: -8.44 dB; `silent: false`

Manifiesto de evidencias: `output/ai-video-history-ep1-sync-v4/manifest-sync-v4.json`.

## Sincronía

- Fuente única del guion: `scriptSource`.
- 10 subtítulos; texto concatenado idéntico al guion de 703 caracteres.
- Primer subtítulo: 0 s.
- Último subtítulo: 50.287333 s, igual a la duración del audio real.
- Cues contiguos: sí.
- La escena visual del esquema comienza en 38.9 s, correspondiente a la frase sobre organizar el poder.

## Validaciones

- `npm.cmd test`: 21 archivos, 77/77 PASS.
- `npm.cmd run typecheck`: PASS.
- `npm.cmd run build`: PASS; permanece el aviso conocido de chunk grande de Vite.
- `npm.cmd run test:e2e`: 14/14 PASS.
- `npm.cmd run render:project -- ...history-ep1-sync-v4.polihumanos-project.json ...history-ep1-sync-v4.mp4`: PASS con Remotion.
- `npm.cmd run render:all`: PASS (`render:clean`, `render:full`, `export:demo`, `verify:media`).
- `git diff --check`: PASS.

La aceptación estética final sigue siendo revisión humana del MP4. No se creó commit, no se modificó el Studio original, no se tocaron checkpoints ni otros worktrees y no se descargaron modelos ni dependencias.
