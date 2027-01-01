# Multimedia Timeline Pro

## Pistas

La timeline comparte el reloj global del proyecto y muestra escenas, cámara, media vídeo/imagen, personajes, objetos/assets, textos editoriales, subtítulos y audio. Cada elemento conserva su nombre, tramo, capa, visibilidad y lock; las pistas de audio además exponen volumen, mute, solo, waveform, duplicar, split y borrar.

La pista Media agrupa instancias de vídeo e imagen sin mezclar sus bytes. La composición puede tener varias instancias del mismo `assetId` y cada una conserva posición, duración, trim, velocidad, proxy y keyframes propios.

## Operaciones

- Playhead global con seek por ruler, play/pause del visor, frame anterior/siguiente, zoom temporal y snap de 0.1 s.
- Arrastre del cuerpo del clip para moverlo y handles para trim de entrada/salida.
- Split en el cabezal con `S` o el botón de tijera; para media, el split preserva el punto de fuente.
- Duplicar, eliminar, ocultar, bloquear, seleccionar desde canvas/timeline y reordenar por layer.
- Audio con waveform real cuando el asset la ofrece, controles de volumen, mute, solo, fades y velocidad.
- Undo/redo transaccional para operaciones individuales y gestos continuos.

## Persistencia

El estado ligero se guarda en `localStorage`; los blobs y proxies se quedan en IndexedDB. El snapshot conserva escenas, elementos, tracks, transformaciones, keyframes, trims, `assetId`, roles y referencias de audio. `createProjectTransfer` materializa los blobs sólo al exportar un paquete portable y la importación registra nuevas claves locales.

## Equivalencia de exportación

`SceneSvg` resuelve elementos visuales en el navegador. `PolihumanosComposition` evalúa el mismo reloj y renderiza las capas multimedia con `Sequence`, `OffthreadVideo` e `Img`; `ProjectAudio` mezcla los tracks existentes. `render-project` acepta un snapshot con fuentes públicas o un paquete portable, materializa los archivos del paquete temporalmente y valida primero que toda capa media tenga asset y fuente renderizable.

## Próximo trabajo

D.4 puede añadir grabación, captura autorizada, chroma key y eliminación de fondo. No se incluyen en esta entrega para mantener el motor local y el contrato temporal verificables.
