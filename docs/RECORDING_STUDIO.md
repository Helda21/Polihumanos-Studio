# Recording Studio · Hito D.4

## Uso rápido

1. Ejecuta `npm.cmd run studio` desde `D:\POLIHUMANOS_IA`.
2. Abre `http://127.0.0.1:5173` y entra a `Recording Studio`.
3. Activa las fuentes deseadas y elige cámara, micrófono, calidad y FPS.
4. Usa `Probar fuentes` para verificar el visor. El sistema no pide permisos antes de este paso.
5. Ajusta una plantilla, la forma/posición de cámara, POLI 2.0, título y fondo.
6. Escribe o importa un TXT en el Teleprompter. Guarda el guion si debe persistir en el proyecto.
7. Pulsa `Grabar`, pausa/reanuda o finaliza. El asset queda en `Grabaciones guardadas`.
8. Selecciona una grabación para `Reproducir`la o `Descargar`la directamente desde el Media Vault.
9. Opcionalmente crea una copia MP4 local y pulsa `Abrir en Hybrid Editor`.

## Estado y diagnóstico

El estado visible distingue preparado, solicitud de permisos, vista previa, grabación, pausa, finalización, procesamiento, guardado, cancelación y error. El panel reporta tiempo, resolución obtenida, FPS solicitado/real, MIME y nivel del Audio Mix. El Media Vault registra tamaño, duración, dimensiones, codec, hash y origen `IndexedDB local`.

La alerta `audio no verificado / bajo` no se convierte en una falsa aprobación: significa que no se observó señal suficiente durante la sesión. Un audio de pantalla ausente es una limitación del navegador, no un archivo inventado.

## Hotfix de audio D.4.2

El bloque `Cadena de audio real` muestra el estado del `AudioContext`, el destino `MediaStreamAudioDestinationNode`, el número de tracks que recibe `MediaRecorder` y RMS independiente de micrófono, audio de pantalla, mixer del proyecto y mezcla final. El micrófono se considera activo sólo con un track real `live` y no `muted`; si permanece bajo RMS `0.002`, Recording Studio muestra una advertencia aunque el contenedor vaya a incluir un stream.

Al finalizar, el servicio local inspecciona el blob con FFprobe y decodifica PCM mediante FFmpeg. La metadata guarda `audioRms`, `audioRmsDb`, `audioPeak`, `audioPeakDb`, `audioNonSilentRatio`, `audioSilent`, `audioContextState` y `audioSourceRms`. Por eso un archivo con AAC/Opus presente pero muestras silenciosas se identifica como silencioso.

La prueba reproducible es `npm.cmd run verify:audio -- output/recording-demo-001-remotion.mp4`; el demo Remotion no se considera válido si el análisis PCM devuelve `silent=true`.

## Integración

La grabación es un `MediaAsset` de vídeo con `recording.composition = canvas-pip`. `addMediaLayer()` crea una instancia no destructiva en la escena seleccionada. El original WebM y la copia MP4, si existe, son assets separados; retirar una instancia del editor no borra el blob.

## Hotfix v0.4.3.1: pantalla negra

La previsualización usa dos elementos `<video>` persistentes, uno para la pantalla y otro para la cámara, con `srcObject`, `playsInline`, `muted` y `play()` explícito. El canvas sólo se considera listo cuando las fuentes habilitadas tienen `track.readyState = live`, dimensiones reales del elemento y datos suficientes para dibujar. REC no comienza si una fuente de vídeo autorizada no entrega fotogramas.

El panel `Fuentes reales` diferencia configuración de actividad efectiva y muestra permiso, id de dispositivo, estado/mute del track, resolución del track, dimensiones del elemento, FPS solicitado/observado, contador de fotogramas y error del navegador. `Reiniciar` vuelve a solicitar las fuentes sin reiniciar la aplicación. El modo sólo audio requiere confirmación explícita.

### Comprobación manual para Insta360 Link 2 y Pantalla 2

1. Cierra otras aplicaciones que puedan usar la Insta360 Link 2 o el micrófono Realtek Audio.
2. Ejecuta `npm.cmd run studio` y abre `http://127.0.0.1:5173` en Chrome o Edge.
3. En Recording Studio activa cámara, micrófono y pantalla; selecciona `Insta360 Link 2` y `Realtek Audio` y pulsa `Actualizar dispositivos`.
4. Pulsa `Probar fuentes`. En el selector nativo elige `Pantalla 2` y autoriza cámara/micrófono. No pulses Grabar si `Pantalla` o `Cámara` muestran `esperando fotogramas`, dimensiones `—` o `frames 0`.
5. Confirma que el canvas muestra la pantalla y la cámara PiP, que el estado indique `composición válida`, y que el medidor responda al hablar.
6. Graba 5–10 segundos, habla, pausa, reanuda y finaliza. Comprueba que el asset tenga duración/tamaño mayores que cero, audio detectado cuando el micrófono entregó señal, reproducción desde Media Vault y apertura en Hybrid Editor.
7. En una prueba separada pulsa `Dejar de compartir` en el control nativo de Chrome/Edge. Debe finalizar la sesión y mostrar que la pantalla terminó; no deben quedar cámara, micrófono ni tracks activos.

## Validación manual pendiente

La suite automatizada cubre navegación, permisos denegados, máquina de estados y composición pura. La prueba con webcam/micrófono/pantalla reales debe hacerse con autorización visible del usuario en Chrome o Edge, comprobando que el selector nativo se abre, que la pista termina al pulsar “Dejar de compartir” y que el audio real no es silencioso.

## Validación D.4.3

El protocolo de validación con dispositivos físicos, la comparación A/B entre el WebM original y la copia MP4, y los criterios de presencia, clipping, eco, canales, niveles, sincronización y reproducción están en [D4_3_PHYSICAL_VALIDATION.md](D4_3_PHYSICAL_VALIDATION.md). La enumeración de dispositivos no se considera una captura física: la prueba requiere permisos visibles y una acción del usuario en Chrome o Edge.
