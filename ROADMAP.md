# Roadmap

## v0.4.3 · Recording Studio

### Hito D.4 · implementado localmente

- Recording Studio integrado en la navegación y en el mismo proyecto Zustand/IndexedDB.
- Capture Engine con permisos explícitos, pantalla/ventana/pestaña, cámara, micrófono, MediaRecorder, Canvas CaptureStream, mezcla Web Audio y detección de fin de pantalla compartida.
- PiP local con plantillas Full screen, Tutorial, Monólogo vertical, Tech, Poli acompaña, Educativo y Documental; capas editables y escenas personalizadas persistentes.
- Teleprompter local con guiones TXT, búsqueda, clasificación, duplicado, exportación y controles de lectura.
- Media Vault conserva originales WebM y permite crear copias MP4 H.264/AAC con FFmpeg local; las grabaciones se pueden abrir como capas en Hybrid Editor.
- Validación: 52 pruebas unitarias, 6 E2E, typecheck y build. La captura con cámaras reales requiere validación manual autorizada por el usuario.

## v0.4.1 · Hybrid Studio

### Hito D.1 · implementado localmente

- Auditoría de módulos v0.3.3 conservada: Precision Engine, Poli Pro/Mini, Voice Studio, Local AI/Kokoro, Script-to-Video, Production Studio, Constitution Engine, Timeline, persistencia y undo/redo.
- Bóveda IndexedDB para multimedia autorizada; `localStorage` queda reservado para manifiestos y referencias `media://`.
- Esquema `0.4.0` con `mediaAssets`, metadatos de archivo y claves de almacenamiento estables.
- Dirección canónica `127.0.0.1:5173`, aviso de origen y paquetes portables para transferir proyectos entre `localhost` y `127.0.0.1` sin eliminar datos.
- Media Vault con clasificación de vídeo/imagen/audio, validación de extensiones, sanitización SVG, tamaño, dimensiones, duración y SHA-256 cuando el navegador lo permite.

### Hito D.2 · implementado localmente

- Media Vault Pro con categorías, búsqueda, filtros, orden, cuadrícula/lista, favoritos, duplicado, renombrado, exportación y retiro seguro.
- `MediaPlayer` oscuro con play/pause/stop, seek, volumen, mute, velocidad, bucle, fullscreen, captura de frame y paso exacto sólo cuando el FPS no es variable.
- Resolver central `media://` → object URL revocable para imágenes, audio y vídeo; los originales permanecen en IndexedDB.
- Motor multimedia dentro del FastAPI Local AI Engine existente: FFprobe, thumbnails, frames, mosaico SVG, extracción WAV/MP3, conversión, proxies 360/480/720 y normalización.
- Cola visible con estados pending/processing/completed/cancelled/error, progreso, cancelación y reintento; concurrencia local configurable y límite de 250 MB.
- Demo end-to-end y evidencia en `output/media-demo/review.json`, incluyendo jobs reales y render `MediaEngineDemo` con Remotion.
- Documentación de motor, resolver, licencias y compatibilidad honesta.

### Hito D.3 · implementado localmente

- Hybrid Editor con vídeo, imágenes, SVG/POLI, texto editorial, Constitution Engine, audio y subtítulos en la misma escena.
- Video Layer Engine con instancias no destructivas, roles, source in/out, velocidad, split, duplicado, transformaciones, mute/volumen, freeze frame y proxies.
- Timeline multimedia con reloj global, trim, split, zoom, snap, frame step, tracks de elementos/audio y undo/redo.
- Mapeo temporal compartido entre preview y Remotion; snapshot validado y error explícito para fuentes `media://` no materializadas.
- Demo `BUILDING IN PUBLIC — Hybrid Demo 001`: cinco escenas, 35 s, vertical 1080 × 1920, MP4 full/clean, SRT y evidencia FFprobe.
- D.4 queda para grabación autorizada, chroma key, eliminación de fondo y otros efectos; no se añaden en D.3.

## v0.1 — MVP funcional · completado

- Dashboard, persistencia local y gestión de proyectos.
- Editor por paneles con biblioteca, visor, inspector y timeline.
- Personajes, escenarios y objetos SVG originales.
- Director IA local determinista.
- Importación/exportación JSON y SRT.
- Composición Remotion y MP4 demo real.

## v0.2 — Graphics & Editor Pro

### Hito A · completado en `feature/v0.2-graphics-editor-pro`

- Corrección de escala, suelo y composición vertical.
- Sistema de anclajes para personajes, objetos y documento constitucional.
- Cámara por escena con zoom, paneo y movimientos deterministas.
- Timeline multipista: escenas, cámara, capas, subtítulos y audio.
- Tipografía envolvente sin truncamiento y controles de contenido.
- Constitution Engine con Artículo 23 literal, explicación y fuente.
- Migración de esquema `0.1.0 → 0.2.0`.
- Render limpio/full, sidecars SRT/VTT/TXT, JSON, stills y verificación FFprobe.

### Hito B · completado en `feature/v0.2-graphics-editor-pro`

- Manipulación directa del canvas: selección múltiple, mover, escalar, rotar y feedback visual.
- Edición inline de textos, menú contextual, atajos y estados visible/oculto/bloqueado.
- Inspector de contenido, caja, tipografía, color, fondo, padding, opacidad y animaciones.
- Timeline con clips arrastrables, handles de entrada/salida y controles por pista.
- Visor con zoom, centrar/ajustar, navegación, play/pause/reset y fullscreen.
- Modos clean/captions-on/sidecar y separación de texto editorial frente a subtítulos.
- Poli Pro / Poli Mini, composición del episodio 001 y evidencia visual regenerada.
- Tests unitarios/E2E, build, MP4 clean/full, FFprobe y stills validados.
- v0.2.2: rig oficial POLI 2.0 Pro/Mini, assetId sin fallback silencioso, panel Capas, transformaciones con pivote, snap y guías.
- v0.2.2: undo/redo por transacciones, keyframes con easing, Asset Studio y snapshot JSON renderizable desde CLI.
- v0.2.2: proyecto independiente `POLI 2.0 — Presentación oficial` de 18 s, 1080 × 1920, 30 fps.

### Hito C · siguiente

- Mezcla real de múltiples pistas de audio y controles de volumen por clip.
- Captura de voz/TTS como archivo que entre en el render final.
- Progreso de render y errores conectados al editor.
- Keyframes con curvas avanzadas y edición gráfica de easing.

## v0.3.3 — Voice Studio Pro & Production Engine · implementado en la rama

### Estado implementado en `feature/v0.2-graphics-editor-pro`

- Precision Engine: espacios de coordenadas centralizados, inversa de cámara con `getScreenCTM`, bounds compartidos por render/handles y debug editorial fuera del render.
- Poli Mini: rig SVG Mini independiente, pivote de suelo común, bounds propios y `instanceId` por instancia.
- Selección y composición: rectángulo, alineación, distribución, snap, avisos fuera de bounds y atajos básicos.
- Voice Studio: perfiles, importación de audio local y grabación personal con `MediaRecorder`.
- C.1 Local AI Engine: servicio FastAPI loopback, catálogo de modelos, jobs, cancelación, caché y estados honestos.
- C.2 Model Manager: acciones verificables, activación/desactivación y descarga bloqueada sin autorización.
- C.3 inicial: editor de texto, solicitudes Kokoro/Piper reales condicionadas al runtime, WAV no silencioso, waveform y assets generados.
- C.4: audio real en Remotion con fades, volumen maestro, solo/mute, normalización preventiva y ducking.
- A/B: biblioteca visual de voces, perfiles de identidad, waveform, historial, favoritos, WAV/MP3 local y asignación de personaje.
- C: parser estructurado determinista, plan de escenas editable, importación JSON y declaración explícita de que no es un LLM.
- D/E: plantillas de series, Production Studio y cola secuencial con estados, progreso, reintentos, cancelación y caché del motor.
- F: mover, recortar, dividir, duplicar, eliminar, velocidad, volumen, fades, pausas, mute/solo y reproducción de clips.
- G: amplitud suavizada, silencio, estados de boca, parpadeo, cabeza y gesto deterministas sólo en el personaje que habla.
- H/J: backdrop de oficina con profundidad, suelo, luz y paneles; gestión de episodios, fuentes, estado y variantes de revisión.

### Pendiente explícito

- Visemas fonéticos calibrados, subtítulos desde audio, vídeo/PiP y render profiles avanzados.

- Curvas de animación y keyframes avanzados.
- Lip-sync y transcripción Whisper.
- Historial remoto y colaboración con conflictos resueltos.

## v0.4 — Automatización editorial

- Calendario, episodios y guiones.
- Fuentes bibliográficas y notas de investigación.
- Generación de descripciones, hashtags y miniaturas.
- Métricas de publicación sin automatizar publicaciones.

## v1.0 — Plataforma profesional

- Autenticación y multiusuario.
- Almacenamiento cloud.
- Cola de render distribuida.
- API pública, gestión de assets, permisos e historial.
