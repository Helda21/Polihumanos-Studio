# Capture Engine · Hito D.4

## Contrato

`src/lib/captureEngine.ts` es la única entrada para permisos y captura del navegador. Expone:

- `getCaptureCapabilities()` para detectar `MediaRecorder`, `getDisplayMedia`, `getUserMedia`, `Canvas.captureStream` y MIME soportados.
- `enumerateCaptureDevices()` para cámaras y micrófonos, sin iniciar permisos.
- `requestCaptureStreams()` para pedir únicamente las fuentes seleccionadas mediante una acción visible.
- `transitionCaptureState()` para la máquina `idle → requesting → previewing → recording/paused → finalizing → processing → saved` y las rutas `cancelled/error`.
- `createAudioMix()` para unir las pistas autorizadas en `AudioContext.createMediaStreamDestination()`.
- `stopCaptureStreams()` y `sha256Blob()` para liberar recursos y verificar el archivo.

## Seguridad y privacidad

No se invocan permisos en `useEffect`, al navegar ni al abrir la aplicación. La pantalla usa el selector nativo del navegador; la aplicación no puede leer ventanas o pestañas que el usuario no seleccione. Si se deniega un permiso, el estado muestra el error y no se persiste un archivo. Al finalizar o cancelar se detienen las pistas, se cierra `AudioContext` y se limpian las referencias de vídeo.

La pista de pantalla escucha `ended`; si Chrome/Edge termina la compartición, el grabador finaliza de forma segura. El audio del sistema es opcional y sólo se considera disponible si el navegador devuelve una pista de audio. La resolución solicitada no se presenta como garantía: Recording Studio muestra `track.getSettings()` cuando el dispositivo responde.

### Hotfix v0.4.3.1

La captura no considera suficiente que `MediaRecorder.state` sea `recording`. Cada stream se asigna a un `HTMLVideoElement` real y se espera `play()`, `loadedmetadata`, dimensiones no nulas y fotogramas mediante `requestVideoFrameCallback` cuando el navegador lo ofrece. El diagnóstico se actualiza con el estado del track y del elemento; los errores de decodificación y la pérdida de pantalla/cámara son visibles y liberan la captura de forma segura.

## Flujo de grabación

1. Seleccionar pantalla, cámara, micrófono, audio del sistema, calidad y FPS.
2. Pulsar `Probar fuentes` o `Grabar`; en ese momento aparecen los diálogos nativos.
3. Las fuentes se dibujan en el canvas PiP y se graban mediante `Canvas.captureStream()`.
4. Los chunks de `MediaRecorder` se acumulan durante la sesión y se combinan al detener.
5. El blob se guarda en IndexedDB; el proyecto conserva una referencia `media://`, SHA-256 y metadatos.
6. El mismo `MediaAsset` se puede reproducir, descargar, convertir a MP4 o añadir al Hybrid Editor.

Si se activa `Incluir mixer del proyecto`, las pistas no silenciadas y respetando `solo` de `Project.audioTracks` se resuelven desde sus fuentes locales y entran al mismo `AudioContext` que el micrófono y el audio de pantalla.

Las sesiones largas todavía escriben un blob único al finalizar. Es deliberado en este hito: evita inventar una base de chunks sin resolver y queda señalado como trabajo posterior.
