# Serie histórica — Episodio 1

Fecha de generación: 2026-12-23  
Worktree: `D:\POLIHUMANOS_IA-worktrees\studio-ai-video-mvp`  
Rama: `feature/studio-ai-video-mvp`  
Base: `9368eccd69f0f08aae41ae5c7cfcc80110e5811a`

## Proyecto

**Serie:** La historia constitucional de Colombia, contada en orden  
**Episodio:** Episodio 1 · Antes de la Constitución nacional  
**Formato:** vertical 9:16, 1080 × 1920, 30 FPS  
**Estado:** video interno editable, pendiente de revisión humana antes de publicar.

La fuente histórica principal es el [Archivo General de la Nación — Constituciones de Colombia](https://www.archivogeneral.gov.co/Constituciones-de-Colombia). La narración sigue la secuencia de Cundinamarca (1811 y reforma de 1812), Antioquia y Cartagena (1812), las constituciones provinciales de Antioquia, Neiva y Mariquita (1815) y la Constitución republicana de Cúcuta (1821).

Las ilustraciones son gráficos SVG/geométricos propios del proyecto. El recurso visual de provincias está rotulado explícitamente como **“MAPA ESQUEMÁTICO · NO ES DOCUMENTO AUTÉNTICO”**; no se presenta como fotografía, mapa histórico original ni documento de archivo.

## Narración exacta

> ¿La historia constitucional de Colombia empezó con la Constitución de 1991? No. Para entenderla, tenemos que retroceder hasta 1811. Ese año, la Provincia de Cundinamarca sancionó su propia Constitución y la reformó en 1812. Antioquia y Cartagena también aprobaron sus textos constitucionales en 1812. Después, en 1815, hubo constituciones provinciales en Antioquia, Neiva y Mariquita. Eran documentos locales, anteriores a la Constitución republicana de Cúcuta de 1821. Por eso, el comienzo de esta historia no fue un solo documento. Fueron varias provincias preguntándose cómo organizar el poder y gobernarse. En el próximo episodio llegaremos a 1821 y veremos qué cambió con la Constitución de Cúcuta.

El mismo texto se conserva en `Project.scriptSource`, `AudioAsset.text` y las cues de subtítulos. No se resumió ni se sustituyó por el texto de los rótulos decorativos.

## Voz y alineación

- Proveedor: `local-kokoro`.
- Modelo/runtime: Kokoro-82M ONNX local, `kokoro-onnx 0.6.1`.
- Voz V3.1 preservada: `em_santa`.
- Velocidad: `0.97×`.
- Duración WAV medida: `50.287333 s`.
- Método de sincronización: medición de cada frase con la misma voz y velocidad (`phrase-duration`); no hay timestamps fonéticos palabra por palabra disponibles.
- No se descargó un modelo nuevo ni se usó un servicio externo.

## Tabla completa de subtítulos

Los intervalos son los tiempos finales de las cues del proyecto, medidos contra el WAV real. Hay 18 fragmentos; cada uno tiene como máximo dos líneas mediante `fitSubtitleLayout`.

| # | Texto | Inicio (s) | Fin (s) |
|---:|---|---:|---:|
| 1 | ¿La historia constitucional de Colombia empezó con la Constitución | 0.000000 | 3.587121 |
| 2 | de 1991? | 3.587121 | 5.698814 |
| 3 | No. | 5.698814 | 6.378288 |
| 4 | Para entenderla, tenemos que retroceder hasta 1811. | 6.378288 | 10.539674 |
| 5 | Ese año, la Provincia de Cundinamarca sancionó su propia | 10.539674 | 13.890702 |
| 6 | Constitución y la reformó en 1812. | 13.890702 | 17.004383 |
| 7 | Antioquia y Cartagena también aprobaron sus textos constitucionales en | 17.004383 | 20.972260 |
| 8 | 1812. | 20.972260 | 22.683157 |
| 9 | Después, en 1815, hubo constituciones provinciales en Antioquia, | 22.683157 | 27.304832 |
| 10 | Neiva y Mariquita. | 27.304832 | 28.735172 |
| 11 | Eran documentos locales, anteriores a la Constitución republicana de | 28.735172 | 32.687393 |
| 12 | Cúcuta de 1821. | 32.687393 | 35.139761 |
| 13 | Por eso, el comienzo de esta historia no fue | 35.139761 | 37.588999 |
| 14 | un solo documento. | 37.588999 | 39.099498 |
| 15 | Fueron varias provincias preguntándose cómo organizar el poder y | 39.099498 | 42.706659 |
| 16 | gobernarse. | 42.706659 | 43.827008 |
| 17 | En el próximo episodio llegaremos a 1821 y veremos | 43.827008 | 47.754806 |
| 18 | qué cambió con la Constitución de Cúcuta. | 47.754806 | 50.287333 |

Comprobaciones en `output/ai-video-history-ep1/subtitle-alignment.json`:

- todas las palabras del guion están cubiertas: `true`;
- primera cue en `0`: `true`;
- cues contiguas, sin huecos: `true`;
- última cue termina exactamente en la duración del WAV: `true`;
- máximo de líneas visibles: `2`;
- los textos decorativos no duplican literalmente una cue: `true`.

## Dirección visual

Poli permanece visible en las escenas y usa entradas, desplazamientos, expresiones y gestos deterministas sincronizados con el tiempo de Remotion. La línea temporal muestra 1991 → 1811 → 1812 → 1815 → 1821; el marcador y las etiquetas provinciales se seleccionan a partir del texto de la frase correspondiente, no de una posición fija del arreglo.

Se verificaron en disco frames representativos de:

- apertura con la pregunta de 1991;
- retroceso a 1811 y Cundinamarca;
- Antioquia y Cartagena en 1812;
- Antioquia, Neiva y Mariquita en 1815;
- referencia esquemática a Cúcuta de 1821;
- cierre con la última frase completa y el crédito de fuente.

El rótulo histórico es independiente del subtítulo inferior. No se utilizan imágenes auténticas de archivo ni se presentan gráficos generados como documentos reales.

## MP4 generado por Remotion

Archivo: `output/ai-video-history-ep1/history-ep1-before-constitution.mp4`  
SHA-256: `db2a840f1420f524bad9a8df30e16da86c045d4fcbe2dd9c98fdd0bceacd37d7`  
Tamaño: `22,465,829` bytes  
Duración del contenedor: `50.581000 s`  
Frames de video: `1517` (`30 FPS`)  

FFprobe:

- H.264, `1080 × 1920`, `30/1 FPS`, stream de video `50.566667 s`.
- AAC estéreo, `48 kHz`, stream de audio `50.581000 s`.
- RMS del audio decodificado: `-27.788 dB`.
- Pico: `-8.441 dB`.
- Proporción no silenciosa a -60 dB: `0.855757`.
- `silent=false`.
- FFmpeg decodificó audio y video completos con código `0`.
- Frames esperados desde el proyecto: `ceil(50.537333 × 30) = 1517`; frames leídos: `1517`.

El RMS demuestra que existe señal audible decodificable, pero no sustituye la escucha humana de naturalidad, pronunciación, mezcla o sincronía perceptual.

## Proyecto editable y evidencias

- Paquete editable con proyecto y audio: `output/ai-video-history-ep1/history-ep1-editable.polihumanos-project.json`.
- JSON editable sin bytes de transferencia: `output/ai-video-history-ep1/history-ep1-editable.json`.
- Alineación completa: `output/ai-video-history-ep1/subtitle-alignment.json`.
- FFprobe, conteo de frames y audio: `output/ai-video-history-ep1/ffprobe-history-ep1.json`.
- Decodificación completa: `output/ai-video-history-ep1/decode-history-ep1.json`.
- Frames representativos: `output/ai-video-history-ep1/frames/`.
- Capturas de interfaz: `ai-video-history-ep1-studio-final.png` y `ai-video-history-ep1-exported-final.png`.

El paquete contiene un proyecto `0.4.0` con 18 escenas, 18 cues, una pista WAV local y el `scriptSource` completo. Se conserva como proyecto editable; el MP4 es una exportación de revisión interna, no una publicación.

## Validación ejecutable

```powershell
Set-Location D:\POLIHUMANOS_IA-worktrees\studio-ai-video-mvp
npm.cmd run studio
```

Abrir `http://127.0.0.1:5173/`, entrar en **AI Video Studio**, seleccionar `em_santa` y `0.97×`, pulsar **Generar video V3.1 editable** y después **Exportar MP4 con Remotion**. El flujo usa el Local AI Engine en `127.0.0.1:8765` y el exportador local de Remotion en `127.0.0.1:8787`; no solicita permisos físicos.

## Estado y limitaciones

- La validación automática del contenido, la cobertura de subtítulos, el formato, el audio y la decodificación pasa.
- La comparación visual fue representativa mediante frames de preview/exportación; no es una comparación píxel a píxel.
- La alineación es por frases medidas, no por fonemas o palabras.
- La aprobación de tono, pronunciación, ritmo, mezcla y calidad editorial queda pendiente de revisión humana del MP4 completo.
- No se creó commit, merge, push ni despliegue.
- No se modificaron el Studio original, los checkpoints ni los demás worktrees.
