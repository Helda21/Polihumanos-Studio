# Evidencia HOTFIX DE AUDIO D.4.2

Fecha: 2026-11-18 · rama `feature/v0.2-graphics-editor-pro` · base estable `0c51ab0` · proyecto `D:\POLIHUMANOS_IA`.

## Diagnóstico y corrección

El flujo anterior podía producir un contenedor con un track Opus/AAC y aun así guardar muestras prácticamente silenciosas. El medidor sólo exponía un `AnalyserNode` global y la persistencia usaba la existencia del track como señal de éxito.

La corrección conserva la composición y añade:

- estado efectivo de cada track (`readyState`, `muted`, `enabled`, `deviceId`) y permisos concedidos en `Fuentes reales`;
- un `AudioContext` reanudado desde la acción explícita de grabar;
- entradas separadas para `Micrófono`, `Audio de pantalla` y `Audio del proyecto`, cada una con `AnalyserNode` y RMS/peak propios;
- una sola salida `MediaStreamAudioDestinationNode`, sin conexión a `AudioContext.destination`, y un único track de esa salida en `MediaRecorder`;
- advertencia si el micrófono está habilitado pero su track está detenido/muted o sus muestras permanecen bajo el umbral RMS `0.002` (aprox. −54 dBFS);
- inspección final con FFprobe y decodificación PCM local: RMS, peak, dB, porcentaje sobre −60 dBFS y `silent`.

## Prueba de combinaciones

`e2e/recording.spec.ts` usa dispositivos sintéticos de Chromium y verifica para cada combinación `AudioContext: running`, `destino: 1 track live`, medidor de micrófono y diagnóstico final `Audio verificado`:

1. micrófono solamente;
2. pantalla + micrófono;
3. pantalla + cámara + micrófono.

La prueba existente mantiene además la validación de frames, canvas no negro, persistencia en Media Vault, reproducción y apertura en Hybrid Editor.

## Alcance y protocolo manual

Las pruebas E2E de esta entrega son sintéticas: Chromium inyecta dispositivos de cámara, micrófono y pantalla de prueba. `recording:demo` también usa una fuente de audio sintética. No se ejecutó una captura con micrófono, altavoces, cámara o pantalla físicos durante este cierre; los vídeos personales descritos por el propietario no estaban disponibles en el workspace.

Protocolo breve para la validación manual autorizada en Chrome o Edge:

1. Cerrar otras aplicaciones que puedan usar el micrófono/cámara y seleccionar las fuentes reales en Recording Studio.
2. Probar primero micrófono solamente: hablar 10 s y confirmar track `live`, `enabled`, no `muted`, RMS visible y ausencia de advertencia de silencio.
3. Probar pantalla + micrófono: compartir una pestaña o pantalla con audio, reproducir una señal conocida y hablar. Confirmar RMS independiente de micrófono y audio de pantalla, sin eco ni duplicación.
4. Probar pantalla + cámara + micrófono: hacer una palmada o gesto visible al comenzar y hablar durante la captura; comprobar sincronía entre imagen, voz y gesto en la previsualización y en el archivo guardado.
5. Finalizar, reproducir desde Media Vault y abrir en Hybrid Editor. Confirmar duración/tamaño positivos, audio no silencioso, exportación reproducible y advertencia si se repite la prueba sin señal.
6. Repetir una prueba pulsando `Dejar de compartir` desde el control nativo. La sesión debe finalizar limpiamente y liberar cámara, micrófono y tracks.

Registrar para cada modalidad la fecha, navegador, dispositivos, permiso concedido, RMS por fuente, RMS final, duración y resultado de reproducción. Si se exporta el archivo, ejecutar `npm.cmd run verify:audio -- <archivo>` para confirmar el análisis PCM.

## Evidencia de archivo

`npm.cmd run recording:demo` genera localmente `output/recording-demo-001-remotion.mp4` con imagen y seno sintético. La revisión se conserva en `output/recording-demo-001-review.json` y queda fuera de Git.

La última comprobación del MP4 mostró:

- FFprobe: vídeo H.264 1280×720, audio AAC, 4.011 s, 2 streams;
- análisis PCM: RMS `0.062334` (`−24.105 dBFS`), peak `0.089508` (`−20.963 dBFS`), `98.72%` de muestras sobre −60 dBFS, `silent=false`.

`npm.cmd run verify:audio -- output/recording-demo-001-remotion.mp4` reproduce esta comprobación. El mismo comando falla si la pista tiene duración positiva pero muestras silenciosas.

El endpoint local `/media/inspect` devuelve el mismo análisis para los blobs de Recording Studio antes de crear el `MediaAsset`; si el servicio no está disponible, el editor conserva la medición RMS en vivo y marca el resultado como no verificado en lugar de inventar una aprobación.

## Estado de pruebas

```text
npm.cmd run typecheck                         PASS
npm.cmd test -- --run                         PASS · 18 archivos · 53 pruebas
npm.cmd run build                             PASS · Vite producción
npm.cmd run test:e2e -- e2e/recording.spec.ts PASS · 4 pruebas
npm.cmd run test:e2e                           PASS · 10 pruebas completas
npm.cmd run media:demo                          PASS · inspección RMS del motor multimedia
npm.cmd run verify:audio -- output/...mp4     PASS · FFprobe + PCM RMS
python .venv-ai\Scripts\python.exe -m py_compile scripts\media_engine.py PASS
```

No se modificó `main`, no se publicó ni desplegó. No se encontraron los dos vídeos personales descritos en `Downloads` ni en el workspace durante esta ejecución; la validación de hardware real debe repetirse con el micrófono/cámara/pantalla autorizados en Chrome o Edge. Las pruebas sintéticas no sustituyen esa comprobación física.
