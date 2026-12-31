# AI Video Studio V3 — Subtítulos sincronizados y dirección visual

Fecha de validación: 2026-12-23  
Worktree: `D:\POLIHUMANOS_IA-worktrees\studio-ai-video-mvp`  
Rama: `feature/studio-ai-video-mvp`  
Base sin commit: `9368eccd69f0f08aae41ae5c7cfcc80110e5811a`

## Resultado

V3 queda implementado y validado en el worktree aislado. Conserva el flujo de voz V2 con Kokoro local y añade una dirección visual determinista, editable y sincronizada con la duración real del WAV.

Flujo validado:

`AI Video Studio → voz Kokoro → preescucha → subtítulos por fragmentos → dirección visual → preview → Remotion → MP4`

No se activan cámara, micrófono ni pantalla durante este flujo. No se descargaron modelos ni se usaron proveedores externos.

## Implementación

### Subtítulos

- `src/lib/subtitleTiming.ts` divide el guion por palabras y puntuación sin eliminar palabras, tildes ni signos.
- Las cues son contiguas, se distribuyen sobre la duración real del audio y la última termina exactamente en la duración efectiva.
- `fitSubtitleLayout` usa `CanvasRenderingContext2D.measureText` en el navegador, márgenes seguros y como máximo dos líneas; no añade elipsis.
- `SceneSvg` usa la misma cue en preview y Remotion. La coincidencia de texto es exacta para que un gráfico de dirección no oculte accidentalmente el subtítulo.
- No se activa resaltado palabra por palabra: Kokoro no entrega timestamps fonéticos fiables en este flujo. La UI lo declara explícitamente.

### Dirección visual

- `src/lib/aiVideoPlan.ts` clasifica los fragmentos como introducción, pregunta, información, explicación, participación o cierre.
- Cada fragmento genera una escena editable con transición (`fade`, `slide`, `wipe` o `cut`), gesto, keyframes de Poli, movimiento de cámara y gráfico semántico cuando corresponde.
- Las intensidades `Suave`, `Equilibrada` y `Dinámica` modifican la amplitud determinista de los movimientos; no se usan temporizadores aleatorios.
- Se añadieron gráficos de pregunta, libro, barras y cierre; el personaje conserva presencia durante la explicación.
- `PolihumanosComposition.tsx` aplica las transiciones también en el render, para que no queden limitadas al preview.
- `isDirectedAIVideoProject` hace que un proyecto V3 ya generado y persistido sea la fuente directa del preview; el panel no reconstruye una versión distinta desde el prompt inicial.

### Interfaz

`src/components/AIVideoStudio.tsx` conserva la selección y preescucha de las tres voces españolas V2 y añade controles para:

- intensidad de movimiento;
- gestos de Poli;
- movimiento de cámara;
- estilo y posición de subtítulos;
- transiciones automáticas;
- scrubber de preview;
- aplicación de la dirección al proyecto editable.

El proyecto mantiene el esquema `0.4.0`; no se creó un segundo editor ni se añadió un campo persistente incompatible.

## MP4 V3 para revisión humana

Se utilizó el guion exacto de la comparación V2 y la voz `em_santa` a `0.97×`:

> Hola, soy Poli. Hoy quiero hablarte de algo sencillo pero importante: participar también es informarse. Cuando hacemos una pregunta, escuchamos a los demás y cuidamos las decisiones comunes, la ciudadanía deja de ser una palabra bonita y se convierte en una práctica diaria.

Archivo principal: `output/ai-video-v3/ai-video-naturalness-v3.mp4`  
SHA-256: `3FA4F604C38FC8EB8358A342F162BCE2702B7C0D3DD789CCE5A50FD4A890BFB1`  
Tamaño: `6,327,481` bytes

FFprobe y audio:

- vídeo H.264, `1080×1920`, `30 FPS`, `17.133 s` de stream;
- audio AAC estéreo, `48 kHz`, `17.152 s`;
- duración de contenedor: `17.152 s`;
- RMS decodificado: `-27.76 dB`;
- pico: `-8.98 dB`;
- proporción no silenciosa a -60 dB: `0.8432`;
- `silent=false`.

FFmpeg local de Remotion decodificó completamente vídeo y audio con código de salida `0`. Estas métricas prueban que existe señal audible y decodificable; no sustituyen la escucha humana de naturalidad, pronunciación o mezcla.

## Comparación V2/V3

V2: `output/ai-video-v2/ai-video-naturalness-v2.mp4`  
SHA-256 V2: `F9CC4057F66EED53D99E285158808D3347168FC9028D443360719EEFEBEC6391`  
V3: `output/ai-video-v3/ai-video-naturalness-v3.mp4`

La comparación visual a tiempos equivalentes muestra:

- V2 mantiene una composición única con el texto largo del proyecto V2.
- V3 distribuye el mismo guion en siete escenas y siete fragmentos legibles.
- V3 incorpora título, pregunta, gráfico de libro/barras, gestos y cambio de plano.
- El preview y el render usan el mismo `Project`, las mismas escenas, cues, keyframes y transiciones. Se verificaron capturas del preview y frames del MP4; no se realizó un diff píxel a píxel.
- `frame-0_5s.png`, `frame-4s.png`, `frame-8s.png`, `frame-12s.png` y `frame-16_5s.png` muestran entrada, explicación, pregunta, gráfico informativo y cierre. El último fragmento sigue visible en `16.5 s`, antes del final de voz.

El manifiesto reproducible de hashes está en `output/ai-video-v3/v3-evidence-manifest.json`; incluye ambos MP4, `ffprobe-v3.json`, capturas del preview/exportación y frames representativos.

## Validaciones

- `npm.cmd run typecheck`: PASS.
- `npm.cmd test -- --run`: PASS — 21 archivos, 69 pruebas.
- `npm.cmd run test:e2e -- --project=chromium`: PASS — 14/14; incluye V3, preescucha Kokoro real, Recording Studio y presets.
- `npm.cmd run build`: PASS — 1711 módulos transformados.
- `git diff --check`: PASS.
- Render real Remotion: PASS.
- FFprobe local: PASS.
- Decodificación completa de vídeo y audio: PASS.
- Prueba interactiva de generación y exportación V3: PASS — 7 escenas, 7 fragmentos, 1 WAV real y MP4 descargable. El encabezado del preview mostró `escena 1/7` antes de exportar.

El build conserva el aviso conocido de Vite sobre un chunk JavaScript superior a 500 kB; no bloquea el flujo.

## Limitaciones pendientes

1. La temporización se estima por palabras y puntuación; no es alineación fonética. El resaltado de la palabra hablada requiere timestamps del proveedor/modelo.
2. El preview usa medición real de Canvas. El render server-side usa el fallback determinista de `fitSubtitleLayout`, porque Remotion no dispone de DOM; se mantiene el límite de dos líneas, pero no se declara equivalencia tipográfica perfecta para todas las fuentes.
3. La paridad se comprobó con capturas representativas y estructura compartida, no con comparación píxel a píxel ni revisión auditiva humana.
4. La elección definitiva de voz y la evaluación perceptual de ritmo/entonación quedan pendientes de escucha humana.
5. No se evaluó Piper: no está instalado y no se autorizó descargar otro modelo.

## Cómo probarlo

```powershell
Set-Location D:\POLIHUMANOS_IA-worktrees\studio-ai-video-mvp
npm.cmd run studio
```

Abrir `http://127.0.0.1:5173/`, entrar en **AI Video Studio**, seleccionar una voz española (para reproducir esta evidencia: `em_santa` y `0.97×`), pulsar **Preescuchar voz**, revisar el preview, pulsar **Generar video V3 editable** y después **Exportar MP4 con Remotion**. `npm.cmd run studio` inicia o reutiliza Vite, Local AI Engine en `127.0.0.1:8765` y el exportador local en `127.0.0.1:8787`.

## Protección de entornos

- El Studio original conserva rama `feature/v0.2-graphics-editor-pro`, HEAD `9368eccd69f0f08aae41ae5c7cfcc80110e5811a` y sus 16 cambios D5.1.
- El worktree de corrección asset-aware sigue limpio en `4c9754c6628b7761f9ddb494423904ee0e19e9ca`.
- El checkpoint D5.1-V4 no fue modificado.
- Este worktree no tiene commit nuevo; los cambios quedan disponibles para revisión.
