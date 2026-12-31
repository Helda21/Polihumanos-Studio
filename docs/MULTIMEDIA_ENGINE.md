# Multimedia Engine · Hito D.2

## Alcance

El motor procesa recursos que el usuario importó explícitamente. El navegador guarda el original en IndexedDB y sólo envía una copia temporal al FastAPI Local AI Engine en `127.0.0.1:8765`. No se crea otro servicio, no se suben archivos a Internet y no se modifican originales.

## Runtime detectado

- Python: `.venv-ai` / 3.12.10; Python 3.14 queda intacto.
- Servicio: `scripts/local-ai-service.py`, versión `0.4.1`.
- FFmpeg/FFprobe: `@remotion/compositor-win32-x64-msvc` `4.0.544`, versión binaria `n7.1`.
- Fallback: `POLIHUMANOS_FFMPEG_PATH`, `POLIHUMANOS_FFPROBE_PATH` y después PATH.
- Caché: `%LOCALAPPDATA%\PolihumanosStudio\media-engine`.
- Límite por upload: 250 MB por defecto (`POLIHUMANOS_MEDIA_MAX_BYTES`). Concurrencia: 1 por defecto (`POLIHUMANOS_MEDIA_CONCURRENCY`).

## API local

| Ruta | Uso |
| --- | --- |
| `GET /media/diagnostics` | Binarios, versiones, códecs, límite, concurrencia y jobs activos. |
| `POST /media/inspect?filename=...` | FFprobe sin crear un job persistente. El body es el blob crudo. |
| `POST /media/jobs?operation=...&settings=...` | Crea un job para `thumbnail`, `frame`, `mosaic`, `extract-audio`, `convert`, `proxy` o `normalize-audio`. |
| `GET /media/jobs/{id}` | Estado, progreso, metadata y artefactos. |
| `POST /media/jobs/{id}/cancel` | Solicita cancelación y termina FFmpeg de forma cooperativa. |
| `GET /media/artifacts/{id}/{name}` | Descarga un artefacto ya verificado. |

Los nombres pasan por `Path(...).name` y una lista blanca de caracteres. El backend usa listas de argumentos y `shell=False`. Cada job comprueba que sus rutas estén dentro del caché, rechaza body vacío y valida tamaño declarado y real.

## Operaciones

- `thumbnail` / `frame`: extraen un PNG a un tiempo concreto y lo escalan.
- `mosaic`: extrae seis frames con `-ss` y compone un contacto SVG con imágenes PNG embebidas. La build n7.1 distribuida por Remotion no trae los filtros `fps` y `tile`, por eso no se declara una implementación que no existe.
- `extract-audio`: WAV PCM `pcm_s16le` o MP3 `libmp3lame`.
- `convert`: MP4, WebM, WAV o MP3 cuando los streams requeridos existen.
- `proxy`: MP4 H.264 a 360p, 480p o 720p, conservando audio opcional.
- `normalize-audio`: WAV PCM con `loudnorm` cuando el filtro está disponible.

## Integridad y compatibilidad

FFprobe devuelve contenedor, bytes, SHA-256, duración exacta, dimensiones, FPS, VFR, codecs, bitrate, aspecto, orientación/rotación, streams y pista de audio. El inspector separa “listo para navegador” de “procesable por FFmpeg”; MKV, AVI o contenedores no soportados por el navegador no se presentan como reproducibles sólo porque el archivo exista.

La prueba reproducible es:

```powershell
npm.cmd run media:demo
```

Genera `output/media-demo/review.json`, un proyecto de demo, thumbnails, mosaico, WAV, proxy y un render Remotion. Los artefactos son locales, ignorados por Git y se pueden borrar/regenerar.

## Fuera de D.2

No hay montaje no destructivo, PiP, cámara/grabación, efectos, eliminación de fondo ni transcripción. La cola multimedia no reemplaza todavía la timeline de clips; deja el contrato y los artefactos preparados para D.3.
