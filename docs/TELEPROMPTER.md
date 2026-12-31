# Teleprompter local

El teleprompter vive dentro de Recording Studio, pero no forma parte del `Canvas.captureStream()` por defecto. Esto permite leer el guion sin quemar controles en el vídeo. Si el usuario comparte una ventana que contiene el panel, el navegador puede capturarlo; la interfaz lo advierte antes de grabar.

## Funciones

- escribir, pegar e importar `.txt`;
- guardar y clasificar el guion como borrador, listo o archivado;
- buscar, duplicar, exportar y eliminar guiones del proyecto;
- reproducir/pausar, reiniciar, espejo, pantalla completa, velocidad WPM, tamaño e interlineado;
- mostrar número de palabras y duración estimada de lectura.

Los guiones se guardan en `Project.teleprompterScripts` y pasan por el esquema Zod; no se usa un segundo almacenamiento de proyecto ni se sube texto a un proveedor.
