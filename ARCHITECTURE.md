# Arquitectura de Polihumanos Studio v0.4.3

## v0.4.3 · Hito D.4

`RecordingStudio` es una vista del mismo `StudioApp` y escribe en el `Project` existente. `src/lib/captureEngine.ts` contiene el contrato de permisos y la máquina de estados; no solicita dispositivos durante el montaje de React. `requestCaptureStreams` mantiene separados pantalla y usuario, detiene todas las pistas cuando una solicitud falla y detecta el evento `ended` de la pista de pantalla.

La composición se dibuja en `HTMLCanvasElement`, donde las fuentes autorizadas se combinan con capas PiP. `Canvas.captureStream(fps)` aporta el vídeo de la composición; `createAudioMix` conecta únicamente las pistas autorizadas a `AudioContext.createMediaStreamDestination`, evitando duplicar el audio original de pantalla. `MediaRecorder` produce el contenedor disponible en el navegador. Al finalizar, el blob se guarda en IndexedDB por `mediaStorageKey`; el proyecto sólo conserva `media://` y metadatos.

Las plantillas y guiones permanecen como campos opcionales del mismo `Project` (`recordingScenes` y `teleprompterScripts`) y pasan por el esquema Zod existente. Una grabación puede añadirse con `addMediaLayer` al Hybrid Editor, sin copiar bytes ni crear un segundo timeline. FFmpeg local convierte una copia a MP4 cuando el usuario lo solicita.

## v0.4.2 · Hito D.3

El Hybrid Editor mantiene el proyecto como fuente de verdad y añade `TimelineElement.kind = "media"`. Cada capa apunta a un `MediaAsset` mediante `assetId`; `src/lib/mediaTimeline.ts` centraliza source in/out, velocidad, frame congelado, duración y split para que browser preview, timeline y Remotion no tengan relojes divergentes.

`PreviewCanvas` resuelve las fuentes originales y proxies de `media://` desde IndexedDB a object URLs revocables. `SceneSvg` conserva la selección y manipulación del Precision Engine; las capas de vídeo se muestran como `foreignObject` durante la edición y las imágenes como `<image>`. `PolihumanosComposition` renderiza las mismas instancias con `Sequence`, `OffthreadVideo` e `Img`, y conserva el audio separado en `ProjectAudio`.

`scripts/render-project.mjs` valida assets y fuentes antes de invocar Remotion. Un snapshot con una referencia `media://` sin materializar falla explícitamente para impedir MP4 incompletos. `scripts/hybrid-demo.mjs` crea fuentes públicas temporales, produce el demo vertical y las elimina al terminar; sus resultados viven en `output/`, ignorado por Git.

## v0.4.1 · Hito D.2

El almacenamiento híbrido separa el manifiesto editorial de los archivos pesados. `src/lib/mediaStorage.ts` guarda blobs autorizados en IndexedDB por `storageKey` estable; `src/lib/projectPersistence.ts` escribe en `localStorage` sólo proyectos JSON ligeros, migra la clave legada sin borrar datos y crea paquetes portables con los bytes incluidos únicamente cuando el usuario los exporta. `StudioApp` hidrata las referencias al iniciar y avisa si el navegador está en un origen distinto de `http://127.0.0.1:5173`.

`MediaVault` registra recursos de imagen, audio y vídeo con metadatos reales disponibles en el navegador, sanitiza SVG y conserva los originales. `MediaVault Pro` añade inspección FFprobe, `MediaPlayer`, cola de jobs, thumbnails, frames, proxies, extracción/normalización de audio y operaciones seguras de nombre/favoritos/duplicado/exportación/retiro.

El frontend llama a `src/lib/mediaProcessing.ts`, que envía blobs sin multipart al FastAPI Local AI Engine existente. `scripts/media_engine.py` detecta `POLIHUMANOS_FFMPEG_PATH`, los binarios de `@remotion/compositor-win32-x64-msvc` o el PATH; siempre ejecuta argumentos como lista con `shell=False`. Los jobs materializan el origen en un caché fuera del repositorio, limitan tamaño/concurrencia, verifican FFprobe antes de procesar y conservan SHA-256/tamaño de cada artefacto.

`media://` nunca llega directamente a `<video>`, `<audio>` o `<img>`. `src/lib/mediaStorage.ts` resuelve la clave IndexedDB a un `URL.createObjectURL`, comparte el object URL mientras tiene referencias y lo revoca al desmontar o cerrar el resolver. FFmpeg y Remotion reciben archivos materializados sólo en sus límites de proceso; el manifiesto persiste claves, no bytes pesados.

## Principios

1. El proyecto audiovisual es la fuente de verdad.
2. Las animaciones dependen del tiempo/frame de Remotion y son reproducibles.
3. El frontend no contiene claves API.
4. Los recursos visuales principales son SVG originales y editables.
5. Un render se considera producido solo si Remotion lo escribe y la verificación multimedia lo valida.
6. El contenido constitucional distingue fuente literal, explicación editorial y plantilla visual.

## Capas

### Presentación

React + TypeScript + Vite. `StudioApp` compone Dashboard, Editor, Recording Studio, Voice Studio, Director IA, Production Studio y Library. El Editor integra Biblioteca, visor, Inspector y Timeline multipista.

### Estado

Zustand centraliza proyectos, selección compartida entre canvas/timeline/inspector, reproducción, tema, avisos y undo/redo. La persistencia local conserva `{ projects, currentProjectId, theme }`; el historial es transaccional y se mantiene en memoria para no inflar el JSON. Al leer proyectos antiguos, `parseProject` migra versiones anteriores a `0.3.3` antes de guardarlas.

### Modelo

`Project` contiene escenas, personajes, objetos, assets importados, assets de audio, perfiles de voz, subtítulos, audio y configuración de exportación. Cada escena tiene `cameraConfig` y keyframes opcionales; cada elemento tiene identidad estable, `assetId`, `instanceId`, `groupId`, `pivot`, `anchor`, `locked`, `visible`, `contentType` y keyframes. El contrato está en `docs/PROJECT_SCHEMA.md`.

### Editor gráfico

`SceneSvg` es compartido por el preview y Remotion. Evalúa keyframes, resuelve anclajes padre/hijo, aplica cámara determinista, envuelve texto, limita solo la vista de captions por `maxLines` y dibuja el Artículo 23 desde un registro fuente. El modo editor añade selección múltiple, arrastre, handles de escala/rotación/pivote, doble clic, menú contextual y edición inline; el render no incluye controles editoriales. Un `assetId` desconocido se representa como error visible.

Los campos de texto (`boxWidth`, `boxHeight`, `fontFamily`, `letterSpacing`, `lineHeight`, `background`, `padding`, `entryAnimation`, `exitAnimation` y `stylePreset`) viven en el mismo `TimelineElement` que usa el Inspector, la timeline y el render. Los subtítulos siguen en `Scene.subtitles`, por lo que una capa editorial no se convierte en caption por accidente.

### Render

`src/video/Root.tsx` registra composiciones para el demo y la presentación oficial:

- `PolihumanosClean`: exportación sin subtítulos incrustados.
- `PolihumanosComposition`: exportación completa con subtítulos.
- `Poli20Presentation`: proyecto independiente oficial de POLI 2.0.

`PolihumanosComposition` acepta `props.project`, por lo que `scripts/render-project.mjs` puede renderizar un snapshot JSON exportado desde el editor. Todas las composiciones reutilizan `SceneSvg` para conservar el lenguaje visual del editor. `scripts/verify-media.mjs` usa el `ffprobe` distribuido por Remotion para comprobar codec, duración y resolución.

`MediaEngineDemo` demuestra la ruta multimedia independiente: un vídeo local entra al `MediaPlayer`, el motor produce artefactos verificados y Remotion vuelve a leer una copia servida desde `public/` sólo durante el render. El script borra esa copia temporal al finalizar.

## Flujo de datos

```text
Dashboard / Director / Editor / Recording Studio
            ↓
      Zustand Project  ←→  Zod + migración
            ↓
  SceneSvg + Timeline + Inspector + Capas
            ↓
  Capture Engine → Canvas PiP → MediaRecorder
            ↓
  Media Vault + resolver media:// + Media Player
            ↓
 Local AI Engine → FFprobe → FFmpeg jobs
            ↓
 Remotion Clean / Full / MediaEngineDemo
            ↓
 MP4 / PNG / WAV / proxy / SRT / VTT / TXT / JSON
```

## Decisiones

- CSS propio para mantener una superficie de producción compacta y un visor fullscreen no destructivo.
- SVG inline para recolor y render reproducible.
- Anclajes por puntos semánticos para evitar personajes y objetos flotantes.
- JSON versionado para conservar compatibilidad entre iteraciones.
- Fuentes legales como datos explícitos y verificables; no se inventa texto constitucional.

### Precision Engine y Voice Studio

`src/lib/precision.ts` es la única fuente para camera frame, conversión pantalla/SVG/composición, transformaciones de elementos y bounds editoriales. `SceneSvg` comparte esa transformación con los handles, la selección por rectángulo y el debug overlay; el overlay se condiciona a `editorMode`.

`VoiceStudio` navega de forma independiente y escribe `audioAssets`, `audioTracks` y `voiceProfiles` en el mismo proyecto local. La captura de micrófono es del navegador; el `LocalAIManager` consulta un servicio FastAPI en loopback, administra estados de modelos y sólo acepta WAV reales de jobs verificados. El transporte del editor reproduce esos mismos assets; Remotion los mezcla con `ProjectAudio`. `DirectorView` usa el parser determinista y `runSequentialBatch` para no paralelizar inferencia local ni ocultar errores.

## Próximo hito

El siguiente hito puede evaluar montaje no destructivo, clips/PiP y composición audiovisual avanzada sin añadir modelos pesados. D.2 no activa todavía cámara, grabación, efectos, eliminación de fondo ni transcripción.

## Próxima separación recomendada

Cuando se agregue backend, separar `projectRepository` (SQLite/D1), `renderQueue` (worker Node) y `providerAdapters` (FastAPI o servicio Node). El contrato JSON debe mantenerse estable y migrarse por `schemaVersion`.
