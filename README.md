# Polihumanos Studio

## Estado v0.4.3.2 · HOTFIX DE AUDIO D.4.2

Recording Studio valida la cadena de audio completa: track real del micrófono, `AudioContext` en estado `running`, entradas separadas para micrófono/audio de pantalla/mixer del proyecto, un único `MediaStreamAudioDestinationNode` y el track que recibe `MediaRecorder`. El visor muestra RMS por fuente y mezcla final; al guardar, FFprobe y FFmpeg/PCM verifican que el audio tenga muestras reales. Una pista AAC existente ya no se considera suficiente: las grabaciones silenciosas quedan marcadas y muestran una advertencia.

La regresión automatizada cubre micrófono solamente, pantalla+micrófono y pantalla+cámara+micrófono. La evidencia técnica está en `docs/D4_2_AUDIO_EVIDENCE.md`.

## Estado v0.4.3.1 · HOTFIX Recording Studio

Recording Studio añade captura local autorizada de pantalla, ventana o pestaña, cámara, micrófono, composición PiP en canvas, teleprompter y guardado directo en Media Vault. El hotfix conecta las streams a elementos `<video>` reales, espera fotogramas válidos antes de REC y muestra diagnóstico por fuente para detectar una cámara o pantalla negra. El visor no solicita permisos al navegar: sólo `Probar fuentes` y `Grabar` llaman a `getDisplayMedia`/`getUserMedia`. La grabación se conserva como `MediaAsset` con referencia `media://`, hash, resolución, FPS, codec y diagnóstico de audio; puede reproducirse, descargarse, mezclar las pistas locales del proyecto y abrirse en Hybrid Editor mediante la misma capa no destructiva.

La conversión H.264/AAC es una copia opcional mediante FFmpeg del Local AI Engine y nunca elimina el WebM original. `npm.cmd run studio` continúa iniciando Vite y el servicio local en una sola terminal sin habilitar descargas de modelos. La guía operativa y la evidencia están en `docs/RECORDING_STUDIO.md`, `docs/CAPTURE_ENGINE.md`, `docs/TELEPROMPTER.md`, `docs/PICTURE_IN_PICTURE.md` y `docs/D4_EVIDENCE.md`.

## Estado v0.4.2 · Hito D.3 implementado

El Hybrid Editor monta vídeo, imágenes, SVG de POLI, texto editorial, Constitución, narración Kokoro, música, SFX y subtítulos en un mismo canvas/timeline. `Video Layer Engine` usa instancias no destructivas sobre `MediaAsset`, mapeo temporal compartido, trim/split con punto de fuente, velocidad, proxies, transformaciones, keyframes y audio original controlable.

La demo local `BUILDING IN PUBLIC — Hybrid Demo 001` genera cinco escenas, 35 segundos verticales y MP4 full/clean con Remotion. `media://` permanece en IndexedDB durante la edición; el render CLI valida y exige materialización antes de cruzar al proceso de Remotion.

## Estado v0.4.1 · Hito D.2 implementado

La primera fase híbrida estabiliza el almacenamiento multimedia sin romper el editor v0.3.3. Los proyectos usan IndexedDB para blobs locales y `localStorage` únicamente para manifiestos ligeros con referencias `media://`. La dirección canónica de desarrollo es `http://127.0.0.1:5173`; `localhost:5173` conserva un almacén separado y ofrece transferencia segura mediante `Exportar paquete` / `Importar paquete`.

La Biblioteca incluye Media Vault Pro para MP4, MOV, WebM, MKV, AVI, PNG, JPG, WebP, SVG, WAV, MP3, AAC, M4A y OGG. El editor inspecciona con FFprobe, reproduce formatos compatibles, crea thumbnails/frames/mosaicos, extrae audio, genera proxies y normaliza mediante el FFmpeg local incluido por Remotion. Los originales siguen en IndexedDB y los artefactos se guardan como recursos locales separados.

El motor multimedia reutiliza el FastAPI Local AI Engine en `127.0.0.1:8765`; no crea un segundo servicio. `npm.cmd run studio` inicia el servicio con `.venv-ai` y Vite en una sola terminal, y elimina temporalmente `POLIHUMANS_ALLOW_MODEL_DOWNLOAD` del entorno. No hay publicación, despliegue ni coste externo.

Plataforma local de producción audiovisual educativa, histórica y ciudadana. La interfaz está en español, usa SVG original y renderiza video real con Remotion.

Eslogan: **Inteligencia artificial al servicio del conocimiento ciudadano.**

## Estado v0.3.3 — Voice Studio Pro & Production Engine

La rama `feature/v0.2-graphics-editor-pro` conserva el Precision Engine y añade Voice Studio Pro, Director IA estructurado, cola de generación local y Production Studio. Kokoro-82M ONNX genera WAV reales en el computador; el endpoint MP3 usa FFmpeg local de Remotion y no crea cuentas ni costes externos.

La generación TTS solo se habilita si el runtime, proveedor y modelo local pasan la verificación. No se simula generación: el editor muestra estados offline/error y conserva el archivo real, su waveform, tamaño, pico y diagnóstico de silencio.

## Estado v0.2.2

Los Hitos A y B de Graphics & Editor Pro están implementados en la rama `feature/v0.2-graphics-editor-pro`:

- Demo vertical de 56 s, 1080 × 1920, 30 fps y siete escenas.
- Personajes y objetos con anclajes editoriales: suelo, mano, documento, escritorio, pantalla y mesa.
- Cámara configurable por escena: zoom, paneo, movimiento determinista y planos general/medio/cerrado/detalle.
- Timeline multipista para escenas, cámara, personajes, objetos, textos, subtítulos y audio.
- Edición directa: selección múltiple con Shift, arrastre, bounding box, escala, rotación, doble clic para editar texto y menú contextual.
- Biblioteca de presets de texto editoriales separada de la pista de subtítulos.
- Inspector con caja, fuente, tamaño, color, fondo, padding, tracking, interlínea, alineación, opacidad y animaciones de entrada/salida.
- Clips de timeline movibles y recortables, con visibilidad y bloqueo por pista; atajos Delete/Backspace, Escape y Ctrl/⌘+D.
- Visor con zoom, centrar/ajustar, navegación de escenas, play/pause/reset y fullscreen real.
- Poli Pro y Poli Mini como un rig SVG original común, con paleta oficial `#FFC928`, `#174DA4`, `#E52432`, `#101C30` y `#F8F7F2`, piezas articuladas, expresiones, poses y motion determinista.
- AssetId explícito e instancias independientes: un asset roto se muestra como error visible y nunca como ciudadano de reemplazo.
- Panel Capas con renombrar, ocultar, bloquear, duplicar, eliminar, reordenar, agrupar/desagrupar y traer/enviar.
- Undo/redo funcional con `Ctrl/Cmd+Z`, `Ctrl/Cmd+Shift+Z`, `Ctrl/Cmd+Y` y agrupación de transacciones de arrastre.
- Keyframes para posición, escala, rotación, opacidad y cámara, con interpolación y easing compartidos por preview y render.
- Asset Studio para importar SVG, PNG, JPG y WebP; los SVG se sanitizan y los recursos importados conservan su identidad separada del rig articulado.
- Proyecto oficial independiente `POLI 2.0 — Presentación oficial`: 18 s, vertical 1080 × 1920, con Poli Pro y Poli Mini.
- Subtítulos sin perder texto en sidecar: preview/burn-in opcional y SRT/VTT/TXT externos con límite visual configurable.
- Constitution Engine con Artículo 23 literal y explicación separada; la fuente está registrada en `src/data/constitution.ts`.
- Migración automática de proyectos `0.1.0`–`0.3.2` a `0.3.3` mediante Zod.
- Render limpio sin subtítulos y render completo con subtítulos incrustados.
- Exportación JSON, SRT, VTT, TXT y registro JSON de la fuente constitucional.

### Capacidades v0.3.3

- Voice Studio Pro: catálogo de voces del endpoint Kokoro, perfiles editables por personaje, favoritos, búsqueda, historial, renombrado, duplicado, WAV/MP3 y grabaciones separadas por origen.
- Script-to-Video determinista: reconoce escenas, lugar, participantes y líneas; genera un plan editable y permite importar JSON versionado.
- Cola de voz secuencial con progreso del job real, reintento, cancelación y estados pending/processing/completed/error/cancelled.
- Timeline de audio con waveform, arrastre, recorte, división, duplicado, mute/solo, volumen, fades, velocidad, pausas y undo/redo.
- Lip-sync 2.0 inicial por amplitud suavizada: sólo anima el personaje con `characterId`/`instanceId` asociado; añade parpadeo, cabeza y gesto deterministas. Visemas siguen fuera de alcance.
- Production Studio con episodios, plantillas configurables, metadatos editoriales, fuentes y estados de revisión; no publica automáticamente.

El demo no fuerza la generación de un episodio al abrirlo: la primera voz real se obtiene desde Voice Studio o Director IA con el Local AI Engine conectado.

## Inicio rápido

El error `ENOENT ... C:\Users\david\package.json` aparece cuando `npm install` se ejecuta fuera del proyecto. En PowerShell:

```powershell
Set-Location D:\POLIHUMANOS_IA
npm.cmd install
npm.cmd run dev
```

Abre `http://localhost:5173`.

## Comandos

```bash
npm run dev          # desarrollo con Vite
npm run hybrid:demo   # demo D.3: capas multimedia, keyframes, Kokoro y MP4 vertical
npm run recording:demo # demo D.4: fuente sintética, persistencia y render Remotion H.264/AAC
npm run typecheck    # TypeScript estricto
npm test             # pruebas unitarias
npm run build        # compilación de producción
npm run test:e2e     # Playwright
npm run render:clean # MP4 sin subtítulos incrustados
npm run render:full  # MP4 con subtítulos incrustados
npm run export:demo  # JSON, SRT, VTT, TXT y fuente constitucional
npm run verify:media # FFprobe: codec, duración y resolución
npm run media:demo    # inspección + jobs FFmpeg + WAV/proxy + render Remotion D.2
npm run verify:audio -- output/audio.wav # stream y contenido audible
npm run ai:service    # servicio local opcional en 127.0.0.1:8765
npm run studio        # Local AI Engine + Vite en una sola terminal
npm run render:stills # frames de control y mosaico SVG desde el MP4 final
npm run render:all   # clean + full + exportación + verificación
npm run render:poli  # presentación oficial de POLI 2.0
npm run render:project -- output/proyecto.json output/proyecto.mp4 # snapshot o paquete portable materializado
```

## Flujo editorial

1. Abre el episodio demo desde el Dashboard.
2. Selecciona una escena en la timeline.
3. Añade personajes, objetos o una tarjeta constitucional desde Biblioteca.
4. En el Inspector ajusta cámara, anclajes, transformaciones, actuación, texto, subtítulos y audio local.
5. Arrastra elementos en el visor para moverlos; usa las esquinas para escalar, el nodo superior para rotar y doble clic para editar texto.
6. En la timeline arrastra un clip para moverlo o sus bordes para cambiar entrada/salida.
7. Usa `Renderizar snapshot` para descargar el JSON exacto del proyecto activo y ejecuta `render:project` para renderizarlo con Remotion.

## Archivos de salida

Los comandos escriben en `output/`:

- `media-demo/review.json`, `media-demo/polihumanos-multimedia-engine-demo-001.json` y artefactos D.2
- `polihumanos-episode-001-clean.mp4`
- `polihumanos-episode-001-full.mp4`
- `polihumanos-episode-001.json`
- `polihumanos-episode-001.srt`, `.vtt`, `.txt`
- `constitution-article-23.json`
- `poli-2.0-presentacion-oficial.mp4`
- `hito-b-editor.png`, `hito-b-canvas-expanded.png` y nuevas capturas de v0.2.2 (evidencia visual local, ignorada por Git)

## Arquitectura

- `src/lib/mediaTimeline.ts`: mapeo temporal común para preview, timeline y Remotion.
- `scripts/hybrid-demo.mjs`: proyecto y render reproducible del Hito D.3.

- `src/components`: shell, dashboard, editor, biblioteca, Director IA, timeline y visor.
- `src/data`: biblioteca, episodio demo y fuentes constitucionales verificadas.
- `src/assets/poli-2.0-design-sheet.png`: hoja de diseño de referencia de POLI 2.0.
- `src/store`: estado Zustand y persistencia local.
- `src/lib`: esquema Zod, migración, precisión de coordenadas, anclajes, tipografía, keyframes y sidecars.
- `src/video`: entrada y composiciones Remotion.
- `scripts`: exportación de assets, servicio Local AI, motor FFmpeg/FFprobe y demo D.2.
- `docs`: contrato del proyecto, render e integración futura de IA.

## Limitaciones honestas de D.4

- El audio del sistema depende de que Chrome/Edge lo ofrezca para la superficie elegida; nunca se simula como disponible.
- El compositor mantiene chunks en memoria hasta finalizar y después escribe un único blob en IndexedDB; el modo chunk persistente para sesiones muy largas queda pendiente.
- El panel de teleprompter queda fuera del vídeo exportado por defecto, pero puede aparecer si el usuario comparte la ventana que lo contiene.
- No se implementan streaming en vivo, publicación automática, eliminación de fondo, chroma key avanzado, colaboración ni transcripción Whisper.

## Limitaciones heredadas de hitos anteriores

- Director IA sigue siendo local y determinista; no llama proveedores externos.
- `render:project` ya acepta un snapshot JSON exportado desde el editor; el navegador no lanza el worker de Remotion directamente ni muestra progreso de render.
- El Local AI Engine es opcional y local; el estado de Kokoro/Piper se reporta sin descargar modelos automáticamente.
- La generación por segmentos usa cola secuencial local, pero no pretende ser una conversación LLM. El lip-sync es amplitud suavizada, no visemas fonéticos.
- La build FFmpeg de Remotion no incluye `fps`/`tile`; el mosaico D.2 se construye honestamente como SVG con seis frames extraídos por `-ss`/`scale`.
- No se implementan todavía montaje avanzado, PiP, cámara/grabación, efectos, eliminación de fondo, colaboración ni transcripción Whisper.

## Hito D.3 · documentación y límites

El contrato de capas multimedia está en `docs/VIDEO_LAYER_ENGINE.md`; el flujo del editor en `docs/HYBRID_EDITOR.md`; la timeline en `docs/MULTIMEDIA_TIMELINE.md`; y la evidencia reproducible en `docs/D3_EVIDENCE.md`. D.3 no activa grabación, chroma key, eliminación de fondo, efectos, Whisper ni publicación.

## Copia privada de Git

No hay remotos configurados en esta copia y no se hizo push. Para una copia privada, crea un repositorio privado en GitHub y añade el remoto de forma explícita:

```powershell
git remote add origin git@github.com:TU_USUARIO/polihumanos-studio.git
git push -u origin feature/v0.2-graphics-editor-pro
```

Modelos ONNX, voces, `.venv-ai`, grabaciones, cachés, multimedia generada, archivos `.env` y credenciales están excluidos o viven fuera del repositorio. Ver `docs/GIT_BACKUP.md`.

## Licencia

MIT. Ver `LICENSE`.
