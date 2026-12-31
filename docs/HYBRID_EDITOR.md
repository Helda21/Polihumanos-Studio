# Hybrid Editor · Hito D.3

## Alcance

El Hybrid Editor combina en una misma escena el rig SVG de POLI, objetos, imágenes transparentes, textos editoriales, tarjetas constitucionales, vídeo local, narración, música, efectos y subtítulos. La escena sigue usando el motor de `Animation Studio`: `TimelineElement`, keyframes, Precision Engine, Zustand y `SceneSvg` son la fuente compartida entre edición y preview.

La edición de vídeo es no destructiva. El proyecto guarda una instancia de capa y una referencia a un `MediaAsset`; nunca copia el archivo fuente dentro de cada clip ni sobrescribe el original.

## Flujo local

1. Importa un vídeo o imagen desde Media Vault Pro, Biblioteca > Media, el explorador o arrastrándolo al dropzone.
2. El blob queda en IndexedDB bajo un `storageKey` estable. El JSON conserva `media://<storageKey>` y metadatos, no bytes pesados.
3. Añade la misma fuente como Principal, Fondo, Secundario u Overlay en la escena y en la posición actual del playhead.
4. Selecciona la capa en el canvas o la timeline. El Inspector controla rol, ajuste, tamaño, trim de fuente, velocidad, frame congelado, volumen, mute y proxy.
5. Mueve, escala, rota, alinea, distribuye, bloquea, oculta, duplica, divide o elimina la instancia. Undo/redo agrupa los gestos del editor.
6. Guarda el snapshot desde el editor. Para Remotion externo, exporta un paquete portable: `render:project` materializa temporalmente sus archivos locales y rechaza explícitamente un JSON con `media://` sin fuente renderizable.

## Preview y render

El preview resuelve cada referencia a un `URL.createObjectURL` revocable. Los proxies 360p/480p/720p se usan sólo cuando la capa selecciona esa calidad; `original` y el render final conservan la fuente original. Los object URLs se liberan al cambiar de proyecto o desmontar el canvas.

Remotion reutiliza la misma evaluación temporal y el mismo contrato de elementos. En el límite de proceso recibe una ruta pública, `data:` URL o archivo materializado. Las referencias IndexedDB no cruzan ese límite.

## Atajos activos

- Espacio: play/pause.
- Flechas: avanzar/retroceder en el canvas; `Shift` aumenta el paso.
- `S`: dividir el clip seleccionado desde la timeline.
- `Delete` / `Backspace`: eliminar capas seleccionadas.
- `Ctrl/Cmd+D`: duplicar.
- `Ctrl/Cmd+Z`, `Ctrl/Cmd+Shift+Z`, `Ctrl/Cmd+Y`: undo/redo.
- `Escape`: cerrar edición contextual o selección.

Los atajos se ignoran cuando el foco está escribiendo en un input, textarea, select o editor inline.

## Límites honestos de D.3

La previsualización de vídeo dentro del SVG depende de `foreignObject` y de la compatibilidad del navegador. El render Remotion es la ruta de exportación verificable. No se incluyen todavía grabación, chroma key, eliminación de fondo, efectos ni Whisper; quedan fuera de D.3.
