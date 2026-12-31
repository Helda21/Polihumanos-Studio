# Almacenamiento multimedia local · v0.4.0

## Decisión

Polihumanos Studio no guarda blobs grandes en `localStorage`. El estado editorial se mantiene como un manifiesto JSON en la clave `polihumanos-studio-state-v0.4` y, como ruta de recuperación, en `polihumanos-studio-state`; ambos contienen referencias `media://` cuando el recurso supera el límite inline o tiene `storageKey`.

Los bytes viven en IndexedDB:

- Base: `polihumanos-studio-media`.
- Object store: `files`.
- Clave: `project/<projectId>/asset/<assetId>` codificada.
- Registro: `Blob`, MIME, nombre, tamaño y fecha de guardado.

El guardado es local al origen. `http://localhost:5173` y `http://127.0.0.1:5173` no pueden leer el almacenamiento del otro por las reglas del navegador. La dirección canónica es `http://127.0.0.1:5173`; en otro origen la interfaz muestra un aviso y ofrece un enlace, pero no redirige ni borra información.

## Transferencia segura

`Exportar paquete` crea un JSON `.polihumanos.json` con:

- sobre versionado (`format`, `version`, `origin`, `exportedAt`),
- proyecto validado por Zod,
- archivos multimedia incluidos sólo por acción explícita.

`Importar paquete` valida el sobre, limita cada recurso a 250 MB, guarda los bytes en el IndexedDB del origen actual y remapea las claves al proyecto importado. El JSON de render simple se conserva como una exportación separada y no sustituye el paquete portable.

## Límites honestos de D.1

El navegador puede dar MIME, tamaño, dimensiones de imagen y duración de audio/vídeo. FPS, códecs y canales no siempre están disponibles mediante APIs web; no se inventan valores. FFprobe, miniaturas reproducibles y edición de clips quedan en D.2.

SVG externos pasan por eliminación de `script`, manejadores `on*`, `javascript:` y `foreignObject` antes de guardarse.
