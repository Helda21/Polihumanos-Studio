# Voice Studio Pro v0.3.3

Voice Studio es una navegación independiente del editor audiovisual. Conserva en el proyecto:

- `audioAssets`: archivos locales importados o grabados, con `dataUrl`, tipo, tamaño y duración cuando el navegador la puede leer.
- `audioTracks`: pistas que referencian un asset y se pueden añadir a la timeline.
- `voiceProfiles`: perfiles de voz con proveedor, idioma, acento, velocidad, volumen, licencia y personaje asignado.

La importación acepta audio local desde el navegador. La grabación usa `getUserMedia({ audio: true })` y `MediaRecorder`; no envía el micrófono a un servicio externo. Si el navegador no ofrece la API, la interfaz muestra el bloqueo real. La duración, waveform, pico y silencio se calculan desde el archivo decodificado cuando el navegador lo permite.

El perfil local de Poli usa `kokoro-onnx==0.6.1`, voz española `em_alex`, y el perfil de narrador usa `ef_dora`. El editor de texto y el botón de prueba de cada perfil envían una solicitud real al `Local AI Engine`; el servicio solo entrega un asset cuando el proveedor está listo, el WAV existe y la señal no es silenciosa. Si el runtime está apagado o bloqueado, la generación no se simula.

## Estado de render

Los assets y pistas se guardan en JSON y aparecen en la timeline. Remotion y el transporte del editor mezclan fuentes reales con fades, volumen maestro, solo/mute, normalización preventiva, ducking, velocidad y pausas. El servicio local convierte a MP3 mediante FFmpeg sólo para jobs reales de Kokoro; los perfiles son identidades editoriales sobre voces compartidas.
