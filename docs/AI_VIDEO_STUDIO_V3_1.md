# AI Video Studio V3.1 — QA de voz, subtítulos y movimiento

Fecha de validación: 2026-12-23  
Worktree: `D:\POLIHUMANOS_IA-worktrees\studio-ai-video-mvp`  
Rama: `feature/studio-ai-video-mvp`  
Base: `9368eccd69f0f08aae41ae5c7cfcc80110e5811a`  

## Resultado

V3.1 conserva la voz local de V3 (`local-kokoro`, `em_santa`, velocidad `0.97`) y usa un único `script` como fuente de audio, subtítulos y escenas. El texto original se conserva en `Project.scriptSource` y en `AudioAsset.text`; la preparación conversacional de Kokoro solo añade pausas derivadas de ese mismo texto.

La alineación disponible no es fonética ni palabra por palabra. Se midió cada fragmento con la misma voz y velocidad, y `buildAlignedSubtitleCues` normalizó esas duraciones contra la duración real del WAV completo. Las cues son contiguas, no se trunca ninguna palabra y la última termina con el audio.

## Guion validado

> Hola, soy Poli. Hoy quiero hablarte de algo sencillo pero importante: participar también es informarse. Cuando hacemos una pregunta, escuchamos a los demás y cuidamos las decisiones comunes, la ciudadanía deja de ser una palabra bonita y se convierte en una práctica diaria.

Proveedor/modelo: Kokoro-82M ONNX local, sin proveedor externo ni modelo nuevo. Voz: `em_santa`. Duración WAV: `16.873333 s`.

## Tabla completa de subtítulos

Las duraciones de la columna “medición” son las muestras de frase generadas con Kokoro. Los intervalos son los tiempos finales normalizados contra el WAV completo.

| # | Frase completa | Medición (s) | Inicio (s) | Fin (s) |
|---:|---|---:|---:|---:|
| 1 | Hola, soy Poli. | 1.340667 | 0.000000 | 1.257589 |
| 2 | Hoy quiero hablarte de algo sencillo pero importante: | 3.306000 | 1.257589 | 4.358726 |
| 3 | participar también es informarse. | 2.525333 | 4.358726 | 6.727571 |
| 4 | Cuando hacemos una pregunta, | 1.873333 | 6.727571 | 8.484819 |
| 5 | escuchamos a los demás y cuidamos las decisiones comunes, | 3.548667 | 8.484819 | 11.813585 |
| 6 | la ciudadanía deja de ser una palabra bonita y | 2.901333 | 11.813585 | 14.535130 |
| 7 | se convierte en una práctica diaria. | 2.492667 | 14.535130 | 16.873333 |

Comprobaciones del manifiesto `output/ai-video-v3.1/subtitle-alignment.json`:

- todas las palabras del guion cubiertas: `true`;
- primera cue en `0`: `true`;
- cues contiguas: `true`;
- última cue termina en la duración del audio: `true`;
- máximo de líneas: `2`;
- gráficos decorativos no reutilizan literalmente el texto de una cue: `true`.

La interfaz y Remotion usan el mismo `Project`, escenas y cues. `fitSubtitleLayout` mide el texto con Canvas cuando existe navegador y conserva como máximo dos líneas sin elipsis. El render server-side usa el fallback determinista de la misma función.

## Dirección visual

`buildDirectedScenes` crea siete escenas editables a partir de las siete cues. La actuación cambia de forma determinista: saludo, explicación con libro, presentación de información, señalamiento de pregunta, presentación de decisiones y cierre. También alterna `fade`, `slide`, `wipe` y `cut`, con movimiento de cámara según el tipo de fragmento.

Durante la validación apareció un defecto visual en `slide/wipe`: transformar el fondo junto al contenido dejaba una zona negra durante la entrada. Se corrigió manteniendo el `SettingBackdrop` fijo y aplicando transformación/recorte solo al contenido. Los subtítulos permanecen fuera de la transición y no se recortan.

Frames revisados en disco:

- `frame-0_5s.png`: apertura, título, Poli y primera cue;
- `frame-1_5s.png` y `frame-4_5s.png`: transiciones sin panel negro y con subtítulo visible;
- `frame-7s.png` y `frame-9s.png`: pregunta, gráfico y subtítulos de una/dos líneas;
- `frame-12_2s.png`: gráfico informativo, caracteres acentuados y cue larga;
- `frame-15s.png` y `frame-16_5s.png`: cierre, Poli visible y última frase hasta el final.

La revisión visual es representativa, no una comparación píxel a píxel. La revisión perceptual de naturalidad, pronunciación, eco y mezcla queda reservada a la escucha humana.

## MP4 V3.1

Archivo: `output/ai-video-v3.1/ai-video-naturalness-v3.1.mp4`  
SHA-256: `7F7A900FCD2D1BD90D352A60D789DD5C3CD80A273194A932A57520956EC8CF7E`  
Tamaño: `6,445,440` bytes

FFprobe y decodificación local:

- vídeo H.264, `1080 × 1920`, `30 FPS`, duración de stream `17.133333 s`;
- audio AAC estéreo, `48 kHz`, duración `17.152000 s`;
- contenedor MP4: `17.152000 s`;
- RMS de audio decodificado: `-27.755 dB`;
- pico: `-8.984 dB`;
- proporción no silenciosa a -60 dB: `0.8432`;
- `silent=false`;
- FFmpeg decodificó vídeo y audio completos con código `0`.

La métrica RMS confirma señal decodificable, pero no se presenta como prueba suficiente de calidad vocal. El MP4 debe escucharse manualmente.

## Validaciones ejecutadas

- `npm.cmd run typecheck`: PASS.
- `npm.cmd test -- --run`: PASS — 21 archivos, 73 pruebas.
- `npm.cmd run build`: PASS — 1711 módulos transformados.
- `npm.cmd run test:e2e -- --project=chromium`: PASS — 14/14.
- `git diff --check`: PASS.
- Generación interactiva con Kokoro local: PASS — 1 WAV, 7 frases medidas, 7 escenas.
- Exportación real mediante Remotion: PASS.
- FFprobe y decodificación completa: PASS.

El build conserva el aviso conocido de Vite sobre un chunk mayor de 500 kB; no bloquea esta iteración.

## Revisión humana pendiente

No hay timestamps fonéticos fiables, por lo que no se activa resaltado palabra por palabra. La distribución por frases es real y no uniforme, pero no demuestra sincronía fonética perfecta. La aprobación definitiva de naturalidad, pronunciación, ritmo, entonación y paridad audiovisual requiere escuchar y revisar el MP4 completo.

## Cómo probarlo

```powershell
Set-Location D:\POLIHUMANOS_IA-worktrees\studio-ai-video-mvp
npm.cmd run studio
```

Abrir `http://127.0.0.1:5173/`, entrar en **AI Video Studio**, seleccionar `em_santa` y `0.97×`, pulsar **Preescuchar voz**, después **Generar video V3.1 editable** y finalmente **Exportar MP4 con Remotion**. El flujo local usa Vite, Local AI Engine en `127.0.0.1:8765` y el exportador Remotion en `127.0.0.1:8787`; no solicita permisos físicos.

## Protección

- No se modificó `D:\POLIHUMANOS_IA` ni sus 16 cambios D5.1.
- No se modificaron el worktree asset-aware, el worktree de integración ni el checkpoint de 18 archivos.
- No se creó commit, merge, push ni despliegue.
- Los modelos y credenciales permanecen fuera de Git.

El manifiesto verificable de todos los artefactos está en `output/ai-video-v3.1/v3.1-evidence-manifest.json`.
