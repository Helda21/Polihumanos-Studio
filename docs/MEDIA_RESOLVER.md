# Media Resolver · `media://`

## Contrato

Una referencia persistida tiene esta forma:

```text
media://project/{projectId}/asset/{assetId}
```

El valor después de `media://` es una `storageKey` de IndexedDB. El JSON del proyecto guarda la clave y los metadatos; no guarda blobs grandes. Los paquetes portables son la excepción explícita: al exportar, `projectPersistence` materializa los bytes en el paquete y al importar los vuelve a escribir en IndexedDB.

## Resolución

`resolveMediaSource(source, storageKey)` aplica estas reglas:

1. Una URL `data:`, `http:` o `blob:` existente se devuelve sin tomar ownership de su revocación.
2. Una referencia `media://` o una `storageKey` se lee desde IndexedDB.
3. El blob se convierte en `URL.createObjectURL` y se registra en una caché por clave.
4. Cada consumidor recibe `revoke()`. Cuando la última referencia termina, se llama `URL.revokeObjectURL`.
5. `revokeAllMediaSources()` permite limpiar la caché completa al cerrar una superficie de trabajo.

El `MediaPlayer`, las thumbnails y las superficies futuras deben usar este resolver; no deben construir object URLs ad hoc ni guardar URLs efímeras en el manifiesto.

## Límites de proceso

FFmpeg/FFprobe no reciben `media://`. Antes de llamar al motor, el cliente obtiene el blob con `getMediaBlob`. El servicio lo escribe en un directorio privado temporal y devuelve sólo metadatos y artefactos. Los artefactos se guardan de nuevo en IndexedDB con otra clave, por ejemplo `asset-{id}-thumbnail-{timestamp}` o `asset-{id}-proxy-{height}`.

## Ciclo de vida

- Importar: guardar original → persistir `storageKey` → inspeccionar → thumbnail opcional.
- Reproducir: resolver → montar `<video>`, `<audio>` o `<img>` → revocar al desmontar.
- Procesar: leer blob → job local → validar estado, bytes y SHA-256 → guardar artefacto.
- Retirar del proyecto: quitar la referencia del manifiesto tras confirmar; conservar el blob local para evitar pérdida accidental.
- Transferir origen: usar paquete portable; no confiar en que `localhost` y `127.0.0.1` compartan IndexedDB.

## Pruebas

Las invariantes de claves y MIME están en `src/lib/mediaStorage.test.ts`; el cliente de jobs tiene pruebas de URLs en `src/lib/mediaProcessing.test.ts`; el flujo real está en `scripts/media-demo.mjs` y su evidencia `output/media-demo/review.json`.
