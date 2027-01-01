# Picture-in-Picture local

La composición D.4 se dibuja en canvas para que la grabación capture exactamente una salida audiovisual: pantalla, cámara, fondo, título y un distintivo vectorial de POLI 2.0. Las capas se conservan como configuración de escena, no como archivos duplicados.

## Capas disponibles

- Fondo: color local.
- Pantalla compartida: cover a pantalla completa cuando existe.
- Cámara: rectángulo, redondeado, cuadrado o círculo; espejo, posición, escala, opacidad y borde.
- POLI 2.0: distintivo local dentro de la composición.
- Título: lower-third editable.

Las plantillas integradas son Pantalla completa, Tutorial profesional, Monólogo vertical, Presentación tech, Poli acompaña, Vídeo educativo y Documental. `Guardar escena` escribe un `RecordingScenePreset` opcional en el proyecto para editarlo y reutilizarlo.

## Límites

El compositor no implementa todavía chroma key, eliminación de fondo, seguimiento facial ni streaming en vivo. La webcam se conserva como fuente original durante la sesión y sólo se graba la composición resultante; no se publica ni se envía a un servicio externo.
