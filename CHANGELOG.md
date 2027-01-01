# Changelog

## [0.4.3.2] · 2026-11-18

### Hotfix de audio D.4.2

- Recording Studio expone permisos, estado real del track del micrófono, `AudioContext`, destino de mezcla y conteo de tracks entregados a `MediaRecorder`.
- El mezclador separa RMS por micrófono, audio de pantalla y mixer del proyecto, y conecta exclusivamente al `MediaStreamAudioDestinationNode` para evitar duplicación y retroalimentación por altavoces.
- Las grabaciones guardan RMS, pico, dB, proporción no silenciosa y estado `audioSilent`; una pista AAC presente pero silenciosa ya no se marca como audio verificado.
- FFprobe + decodificación PCM local mediante FFmpeg verifican los archivos de evidencia y el demo Remotion falla si sus muestras son silenciosas.
- E2E cubre micrófono solamente, pantalla+micrófono y pantalla+cámara+micrófono; no se publican archivos ni modelos pesados.

## [0.4.3.1] · 2026-11-18

### Hotfix

- Recording Studio ahora conecta las streams autorizadas a elementos `<video>` reales antes de dibujar el canvas; la previsualización deja de depender de refs sin nodo y evita la pantalla negra observada.
- Diagnóstico temporal por fuente: permiso, dispositivo, estado del track, mute, dimensiones reales del track y del elemento, FPS, fotogramas recibidos, errores y reinicio de captura.
- REC espera una composición válida con fotogramas; el modo sólo audio exige confirmación explícita. La grabación sintética valida canvas no vacío, persistencia, reproducción y apertura en Hybrid Editor.

## [0.4.3] · 2026-11-18

### Added

- Hito D.4: Recording Studio con fuentes explícitas de pantalla, cámara y micrófono; máquina de estados preparada/solicitando/vista previa/grabando/pausada/finalizando/procesando/guardada/cancelada/error.
- Capture Engine local con `getDisplayMedia`, `getUserMedia`, `MediaRecorder`, Canvas CaptureStream, selección de MIME, dispositivos, métricas reales y manejo de permisos denegados o fin nativo de la pantalla compartida.
- Composición PiP en canvas con plantillas, capas de pantalla/cámara/POLI/título/fondo, espejo de cámara, formas, escala, posición, opacidad y escenas personalizadas guardadas en el proyecto.
- Teleprompter con TXT, edición, búsqueda, persistencia, clasificación, duplicado, exportación, velocidad WPM, tamaño, interlineado, espejo y advertencia de privacidad.
- Grabaciones guardadas en Media Vault como `MediaAsset` `media://` con SHA-256, metadatos de resolución/FPS/codec, nivel de audio y apertura directa en Hybrid Editor; reproducción/descarga local y mezcla opcional de las pistas del proyecto. Conversión MP4 local preservando el original.
- Documentación D.4 y regresiones de captura sintética, plantillas, permisos y navegación sin solicitud automática.

### Honest status

- El audio de pantalla sólo existe cuando el navegador lo entrega; cámara y micrófono requieren acción y permiso del usuario.
- Las sesiones largas todavía acumulan chunks en memoria antes de escribir IndexedDB; no se habilitan servicios de streaming ni modelos pesados.

## [0.4.2] · 2026-11-18

### Added

- Hito D.3: Hybrid Editor con Video Layer Engine, capas de vídeo/imagen sobre el canvas SVG, roles principal/fondo/secundario/overlay y reutilización de fuentes sin duplicar blobs.
- Timeline multimedia con trim, split temporal no destructivo, velocidad, frame congelado, fit, volumen, mute, proxies y keyframes de volumen.
- Importación de vídeo/imagen desde Biblioteca Media con drag-and-drop; preview IndexedDB con object URLs revocables y render Remotion con fuentes materializadas.
- Demo local `hybrid-demo-001` de 35 s vertical con vídeo, tarjeta SVG keyframed, Poli, títulos, narración Kokoro, MP4 full/clean, SRT y FFprobe.
- Documentación `HYBRID_EDITOR.md`, `VIDEO_LAYER_ENGINE.md`, `MULTIMEDIA_TIMELINE.md` y `D3_EVIDENCE.md`.

### Honest status

- El preview de vídeo dentro de SVG usa `foreignObject` y depende del navegador. El render Remotion es la ruta final verificable.
- D.3 no incluye grabación, chroma key, eliminación de fondo, efectos, Whisper ni publicación.

## [0.4.1] · 2026-11-18

### Added

- Hito D.2: Media Vault Pro, `MediaPlayer` oscuro, resolver `media://` revocable y metadatos FFprobe persistidos en `mediaAssets`.
- Motor multimedia local integrado al FastAPI Local AI Engine existente; detección segura de FFmpeg/FFprobe, jobs cancelables y caché fuera de Git.
- Thumbnails, frames, mosaico SVG, extracción WAV/MP3, conversión, proxies 360/480/720 y normalización de audio con verificación de tamaño/SHA-256.
- Cola de procesamiento con estados reales, progreso, cancelación/reintento y demo Remotion `MediaEngineDemo`.
- Documentación `MULTIMEDIA_ENGINE.md`, `MEDIA_RESOLVER.md` y evidencia reproducible en `output/media-demo/review.json`.

### Honest status

- El mosaico usa SVG con seis frames porque la build local de FFmpeg distribuida por Remotion no incluye los filtros `fps`/`tile`.
- D.2 no añade montaje avanzado, PiP, cámara/grabación, efectos ni eliminación de fondo; los originales nunca se sobrescriben.

## [0.4.0] · 2026-11-18

### Added

- Hito D.1: almacenamiento multimedia local en IndexedDB, manifiestos ligeros en `localStorage` y referencias estables `media://`.
- Media Vault para importar imágenes, audio y vídeo autorizado con validación de formato, sanitización SVG, tamaño, dimensiones, duración y SHA-256 cuando está disponible.
- Paquetes `.polihumanos.json` para exportar/importar proyectos con multimedia entre `localhost` y `127.0.0.1` sin depender de acceso cruzado entre orígenes.
- Migración del esquema a `0.4.0` y regresiones para referencias de almacenamiento, clasificación multimedia y envoltorios de transferencia.

### Honest status

- D.1 no simula reproducción ni edición de vídeo: MKV/AVI/MOV se almacenan como recursos locales y se marcan para conversión/inspección posterior en D.2.
- No se inicia cámara, micrófono ni pantalla automáticamente; la captura autorizada queda para D.4.

## [0.3.3] — 2026-11-18

### Added

- Voice Studio Pro con voces del modelo Kokoro detectadas automáticamente, perfiles de identidad compartidos, favoritos, búsqueda, historial, duplicado/renombrado y exportación WAV/MP3 local.
- Director IA con parser estructurado determinista, plan editable, asignación de voces y cola secuencial con progreso, reintentos y cancelación.
- Timeline de audio con waveform real, mover/recortar/dividir/duplicar/eliminar, volumen, mute/solo, fades, velocidad, pausas y transporte de reproducción local.
- Production Studio con plantillas configurables, episodios, metadatos, fuentes y estados de revisión sin publicación automática.
- Esquema `0.3.3`, migración desde `0.1.0`–`0.3.2`, pruebas del parser/cola/lip-sync y verificación MP3 mediante FFmpeg local.

### Verified

- `npm.cmd run verify:kokoro` ✅ (Python 3.12.10, kokoro-onnx 0.6.1, modelo/voces SHA-256 verificados, 54 voces)
- WAV Kokoro real ✅ (24 kHz, 4.73 s, 227148 bytes, peak 0.4145, no silencioso)
- MP3 local ✅ (40460 bytes, generado desde el WAV verificado)
- `npm.cmd run typecheck` ✅
- `npm.cmd test -- --run` ✅ (11 archivos, 31 pruebas)
- `npm.cmd run build` ✅
- `npm.cmd run test:e2e` ✅ (4 pruebas)

### Honest status

- Los perfiles no son modelos emocionales independientes: son identidades editoriales sobre voces Kokoro compartidas.
- No se publican episodios, no se despliega y no se modificó `main`; no había remoto Git configurado.

## [0.3.1] — 2026-11-18

### Added

- Local AI Engine FastAPI en loopback con health, catálogo de modelos, proveedores, jobs cancelables, caché y verificación de WAV no silencioso.
- Model Manager con estados reales, activación/desactivación y descarga bloqueada sin autorización explícita.
- Voice Studio con editor de texto, importación TXT, generación condicionada a Kokoro/Piper, waveform calculada, descarga WAV y detección de silencio.
- Audio Engine conectado a Remotion: fuentes reales, fades, volumen maestro, solo/mute, normalización preventiva y ducking de música/efectos.
- Documentación de motor local, modelos, audio, licencias y estado de lip-sync.

### Honest status

- El entorno actual bloquea Kokoro Python por Python 3.14 y no tiene Piper instalado/modelo español configurado; no se simula TTS.
- Instalación de modelos, Script-to-Audio por segmentos, MP3 y lip-sync fonético/calibrado quedan para los siguientes hitos; el lip-sync inicial por amplitud ya está conectado.

## [0.3.0] — 2026-11-18

### Added

- Precision Engine con espacios de coordenadas centralizados, inversión de cámara basada en `getScreenCTM`, selección por rectángulo, alignment/distribution/snap y overlay DBG exclusivo del editor.
- Poli Mini con bounds y pivote propios, rig Mini independiente y `instanceId` explícito para duplicados y cortes.
- Poli Animation Pack inicial con intensidad/velocidad configurables y motions adicionales (`run`, `goodbye`, `nod`, `deny`, `point-left`, `point-right`, `hold-docs`).
- Voice Studio independiente con biblioteca de audio local, perfiles, importación y grabación real mediante `MediaRecorder`.
- Esquema `0.3.0` y migración desde `0.1.0`, `0.2.0` y `0.2.2`.

### Honest status

- TTS, lip-sync, mezcla de audio dentro de Remotion, importación de vídeo/PiP y render profiles avanzados todavía no están conectados.

## [0.2.2] — 2026-11-17

### Added

- Rig oficial de POLI 2.0 en SVG/React con variantes Poli Pro y Poli Mini, piezas articuladas, expresiones, poses, motions y núcleo energético sutil.
- Identidad `assetId` estable e `instanceId` por capa; los assets inexistentes producen un marcador de error visible y no un fallback silencioso.
- Panel Capas con operaciones editoriales, selección compartida entre canvas/timeline/inspector y transacciones de historial.
- Undo/redo real con atajos, duplicación, agrupación, reordenamiento, split de clips y drag/trim agrupados.
- Keyframes interpolados con easing para transformaciones, opacidad y cámara; preview y Remotion consumen la misma evaluación temporal.
- Asset Studio para SVG/PNG/JPG/WebP con sanitización de SVG e importación de recursos no articulados.
- Snapshot JSON renderizable mediante `npm run render:project` y composición independiente `Poli20Presentation`.
- Proyecto oficial `POLI 2.0 — Presentación oficial`, de 18 s, 1080 × 1920 y 30 fps.

### Fixed

- Corregido el fallback de Poli Mini que podía dibujar un ciudadano cuando faltaba el asset correcto.
- Corregidos los eventos de menú contextual y doble clic cuando los handles de transformación estaban superpuestos.
- Corregida la migración de proyectos antiguos para completar assets, keyframes de cámara y metadatos de v0.2.2.

### Verified

- `npm.cmd run typecheck` ✅
- `npm.cmd test` ✅ (18 pruebas)
- `npm.cmd run build` ✅
- `npx.cmd playwright test` ✅ (2 pruebas)
- `npm.cmd run render:poli` ✅ (18 s, 1080×1920, H.264)
- `npm.cmd run render:project -- output/polihumanos-episode-001.json output/polihumanos-episode-001-snapshot.mp4` ✅ (56 s, 1080×1920, H.264)
- `npm.cmd run render:clean` / `npm.cmd run render:full` ✅ (56 s, 1080×1920, H.264)


## [0.2.1] — 2026-11-17

### Added

- Canvas editor real: selección múltiple, drag, escala, rotación, edición inline de texto y menú contextual.
- Inspector editorial completo para cajas de texto, estilos, animaciones, visibilidad y bloqueo.
- Biblioteca de presets de texto separada de subtítulos.
- Timeline con clips movibles/recortables y controles de visibilidad/bloqueo por pista.
- Visor con zoom, navegación, reset, fullscreen, atajos de teclado y reproducción.
- Poli Pro y Poli Mini con render SVG propio.
- Composición del episodio 001 ajustada para separar fuente editorial y subtítulos; preview de captions limitado por `maxLines` sin truncar sidecars.

### Verified

- `npm.cmd run typecheck` ✅
- `npm.cmd test` ✅ (10 pruebas)
- `npm.cmd run build` ✅
- `npx.cmd playwright test` ✅ (2 pruebas)
- `npm.cmd run render:clean` ✅ (56 s, 1080×1920, H.264)
- `npm.cmd run render:full` ✅ (56 s, 1080×1920, H.264)
- `npm.cmd run verify:media` ✅
- `npm.cmd run render:stills` ✅ (8 frames + mosaic SVG)

## [0.2.0] — 2026-11-17

### Added

- Demo ampliado a siete escenas y 56 segundos.
- Anclajes semánticos y relaciones padre/hijo para capas.
- Cámara configurable y timeline multipista.
- Constitution Engine con Artículo 23 literal, explicación editorial y fuente registrada.
- Tipografía con wrapping y ajuste de tamaño sin elipsis.
- Subtítulos SRT, VTT y TXT; exportación JSON de fuente constitucional.
- Composiciones Remotion `PolihumanosClean` y `PolihumanosComposition`.
- Scripts de exportación, stills y verificación multimedia con FFprobe.
- Migración de proyectos `0.1.0` a `0.2.0`.

### Verified

- `npm run typecheck` ✅
- `npm test` ✅ (9 pruebas)
- `npm run build` ✅
- `npx playwright test` ✅ (1 prueba)
- `npm run render:clean` ✅ (56 s, 1080×1920, H.264)
- `npm run render:full` ✅ (56 s, 1080×1920, H.264)
- `npm run verify:media` ✅
- `npm run render:stills` ✅ (8 frames + mosaic SVG)

## [0.1.0] — 2026-11-17

- Scaffold inicial, dashboard, editor, biblioteca SVG, Director IA local y composición Remotion.
- Persistencia local, JSON/SRT y pruebas base.
