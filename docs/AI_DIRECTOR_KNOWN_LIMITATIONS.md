# AI Director — Limitaciones conocidas después de D6B.6

## Bloqueantes

1. PreviewCanvas no adapta el stage a horizontal ni square. El render Remotion sí respeta la resolución, por lo que no hay paridad aceptable para esos formatos.
2. Kokoro real no está disponible en la ejecución Chromium. La prueba no se suavizó: Preescuchar voz sigue disabled cuando Local AI no está online.
3. La aceptación perceptual humana no se ha realizado. RMS, FFprobe y métricas RGB no prueban naturalidad, inteligibilidad, gusto editorial o ausencia total de artefactos.
4. Falta el archivo de referencia polihumanos-video-source.zip y falta el Anexo 02 en Markdown. Existe un ZIP hardened y un DOCX alternativo documentados en la auditoría 6A, pero no se ejecutó código no revisado de los prototipos.

## Limitaciones de evidencia

- blackdetect no está disponible en el FFmpeg incluido por Remotion; el scan de negros analiza 46 frames representativos, no todos los frames.
- El audio de aceptación es local y no se presenta como una prueba nueva de Kokoro.
- El caso inglés tiene language en-US en la propuesta, pero el WAV seleccionado no fue auditado perceptualmente como inglés.
- Los subtítulos son cues de frase del adaptador; no hay alineación palabra-a-palabra verificada.
- La comparación RGB reescala el PNG del navegador y el de Remotion; no es una prueba pixel-perfect.
- El control del visor avanza en pasos de 0.5 s. Los frames se extrajeron en el tiempo efectivo, no en la etiqueta de segundos enteros mostrada por la UI.
- No se probó hardware físico, captura de cámara, micrófono ni permisos de dispositivos en D6B.6.

## No limitaciones detectadas

- No se requirió IA externa, pago, descarga de modelos ni red.
- Los assets originales no se mutaron.
- La materialización conserva un Project editable, no solo un MP4.
- Los MP4 contienen video H.264 y audio AAC decodificables.
- Los tres formatos exportados tienen la resolución solicitada.


