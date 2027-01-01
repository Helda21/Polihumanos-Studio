# Audio Engine — v0.3.3

Los archivos locales se guardan como `audioAssets` y las instancias editoriales como `audioTracks`. Un asset conserva `dataUrl`, duración, sample rate, pico, detección de silencio y una forma de onda calculada desde el archivo real. Una pista puede referenciar un asset o llevar una fuente local directa.

El preview de timeline muestra la forma de onda, permite seleccionar una pista y ofrece mute/solo. El mezclador base aplicado por Remotion incluye volumen maestro, volumen por pista, fades, velocidad de reproducción, normalización preventiva y ducking de música/efectos durante voces activas.

La composición no crea un stream silencioso para aparentar audio: solo monta `<Audio>` cuando la pista tiene una fuente real. `scripts/verify-audio.mjs` usa los binarios FFmpeg distribuidos por Remotion, comprueba el stream y mide `max_volume` para rechazar WAV silencioso.

Implementado en C.4/F: recorte/división no destructiva mediante `start`, `end` y `clipOffset`, duplicado/eliminación, waveform, fades, volumen, velocidad, pausas, mute/solo, undo/redo, transporte del editor y exportación MP3 local explícita. Medidores en tiempo real y compresión avanzada siguen fuera de alcance.
