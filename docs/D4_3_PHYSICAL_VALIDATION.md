# D.4.3 · Validación audiovisual con dispositivos físicos

Estado: protocolo preparado; captura física pendiente de ejecución visible y autorizada en Chrome o Edge.

Base: `1803e234909a094f1345f2e7068d06340d758733` · rama `feature/v0.2-graphics-editor-pro` · versión `0.4.3.2`.

## Alcance de esta preparación

Windows expone una cámara `Integrated Camera`, un micrófono `Micrófono (Realtek(R) Audio)` y altavoces Realtek. La pantalla no se enumera como dispositivo: debe seleccionarse en el diálogo nativo de compartir pantalla. Esta enumeración no constituye una captura física.

No se ejecutó todavía una captura física autorizada en esta sesión. Las pruebas automatizadas de Recording Studio usan dispositivos sintéticos de Chromium y no sirven como evidencia de calidad de una webcam, micrófono, altavoces o pantalla reales.

## Arranque

Desde `D:\POLIHUMANOS_IA`:

```powershell
npm.cmd run studio
```

Abrir `http://127.0.0.1:5173`, entrar en `Recording Studio` y ejecutar `Actualizar dispositivos`. Los permisos sólo deben concederse al pulsar `Probar fuentes` o `Grabar`.

## Matriz de captura manual

Para cada modalidad, registrar navegador/versión, dispositivo elegido, permisos, estado del track, `AudioContext`, RMS por fuente, pico, canales, duración y observaciones cualitativas.

| Modalidad | Fuentes | Acción | Resultado esperado |
|---|---|---|---|
| Micrófono | pantalla no, cámara no, micrófono sí | Confirmar audio-only, hablar 10 s, pausar, reanudar y finalizar | track `live`, `enabled`, no `muted`, voz natural y sin advertencia de silencio |
| Cámara + micrófono | cámara sí, micrófono sí, pantalla no | Mostrar un gesto y hablar durante 10 s | imagen estable, voz sincronizada con el gesto y sin eco |
| Pantalla + micrófono | pantalla sí, micrófono sí, cámara no | Compartir una pestaña/pantalla con audio y hablar | audio de pantalla y micrófono medidos por separado; sin duplicación |
| Pantalla + cámara + micrófono | todas sí | Hacer una palmada visible al inicio y hablar | imagen, gesto y voz sincronizados; audio del sistema sin realimentación |

En las modalidades con pantalla, activar `Incluir audio de pantalla` sólo cuando el diálogo del navegador ofrezca audio. Si no aparece, registrar la limitación; no simular esa fuente.

## Comparación original contra MP4

1. En `Grabaciones guardadas`, seleccionar el WebM original y pulsar `Reproducir`.
2. Escuchar voz, audio del sistema y eventos de referencia: palmada, palabra inicial y palabra final.
3. Descargar el original si se necesita inspección externa.
4. Pulsar `Crear MP4 local`; esperar el mensaje `MP4 listo · ... · original WebM conservado.`
5. Seleccionar el asset `· MP4`, reproducirlo y comparar los mismos eventos con el original.
6. Verificar que ambos tienen duración y tamaño positivos, que los dos reproducen imagen y sonido y que el MP4 no añade eco, clipping, desfase o canales inesperados.

La comparación no se aprueba sólo por `hasAudio`, AAC presente, RMS o porcentaje de muestras no silenciosas. Debe incluir escucha A/B y revisión de la forma de onda/picos. Para un archivo descargado, complementar con:

```powershell
npm.cmd run verify:audio -- <archivo-original-o-mp4>
```

El verificador confirma presencia y decodificación PCM, pero no sustituye la escucha humana para distorsión, eco o sincronización.

## Lista de calidad

- Presencia: track de audio real, duración positiva y reproducción audible.
- Distorsión: voz comprensible, sin cortes, chasquidos, bombeo ni saturación audible.
- Clipping: no debe haber picos pegados a 0 dBFS ni forma de onda recortada; documentar el pico observado.
- Eco/duplicación: hablar mientras se comparte audio y confirmar que la voz aparece una sola vez y que el audio del sistema no retorna por los altavoces.
- Canales: anotar número de canales y comprobar que no falte un canal ni exista desequilibrio anormal L/R.
- Nivel: observar RMS, pico y respuesta subjetiva; un RMS alto o un porcentaje no silencioso alto no demuestra buena calidad.
- Sincronización: comparar palmada/gesto, palabra inicial y palabra final entre original y MP4; anotar cualquier desfase o deriva temporal.
- Reproducción/exportación: probar el original y el MP4 desde Media Vault y, cuando corresponda, abrir el MP4 en Hybrid Editor.
- Liberación: pulsar `Dejar de compartir` en una prueba aparte y confirmar que la sesión termina y libera cámara, micrófono y tracks.

## Registro de ejecución · 2026-11-20

- Dispositivos físicos enumerados por Windows: cámara `Integrated Camera`, micrófono `Micrófono (Realtek(R) Audio)` y altavoces Realtek.
- Interfaz local: `http://127.0.0.1:5173` respondió correctamente; el puerto ya estaba ocupado por el Vite del proyecto.
- Captura física: pendiente. No se concedieron permisos ni se inició cámara/micrófono/pantalla desde una acción interactiva del propietario.
- Regresión sintética: `npm.cmd run typecheck` PASS; `npm.cmd test -- --run` PASS (18 archivos, 53 pruebas); `npm.cmd run build` PASS; `npm.cmd run test:e2e` PASS (10 pruebas).
- Las tres modalidades E2E (`micrófono`, `pantalla + micrófono`, `pantalla + cámara + micrófono`) siguen siendo sintéticas y no aportan evidencia sobre clipping, eco, canales, calidad de voz o sincronización de dispositivos físicos.

## Evidencia y limitaciones

La evidencia física debe conservar el nombre del archivo, navegador, dispositivos, modalidad, fecha, permisos y observaciones de escucha. Si se detecta un problema reproducible, corregir sólo el flujo afectado y añadir una regresión sintética o un test de análisis que no requiera incorporar grabaciones privadas al repositorio.

Estado al preparar D.4.3: dispositivos físicos enumerados, protocolo listo, captura física no ejecutada. D.5 permanece fuera de alcance.
