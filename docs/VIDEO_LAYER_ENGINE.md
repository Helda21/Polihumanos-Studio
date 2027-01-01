# Video Layer Engine

## Contrato de una instancia

Una capa multimedia es un `TimelineElement` con `kind: "media"` y `assetId` apuntando a un único `MediaAsset`. Puede incluir:

```text
instanceId, assetId, name
mediaRole, start, end, sourceStart, sourceEnd, speed
x, y, width, height, scale, rotation, opacity, crop, fit
volume, muted, freezeFrame, proxyQuality, separatedAudioTrackId
layer, locked, visible, keyframes
```

El asset contiene el origen, `storageKey`, formato, tamaño, hash, dimensiones, duración, FPS/VFR, orientación, códecs, audio y claves de proxies. Duplicar una capa duplica la instancia, no el blob.

## Mapeo temporal único

El módulo `src/lib/mediaTimeline.ts` es la fuente única para preview, timeline y Remotion:

```text
sourceTime = clamp(sourceStart + max(0, sceneTime - start) * speed,
                   sourceStart, sourceEnd)
clipDuration = (sourceEnd - sourceStart) / speed
```

`speed = 2` consume el mismo tramo en la mitad del tiempo. `freezeFrame` mantiene un tiempo de fuente constante. El split calcula el tiempo de fuente en el cabezal y conserva el `sourceStart` del segundo clip; no recorta el archivo ni re-encodea el original.

## Capas y composición

Los roles son semánticos y no duplican fuentes: `main`, `background`, `secondary` y `overlay`. El editor puede combinar vídeo, imágenes SVG/PNG, POLI y texto en el mismo canvas. `fit` admite `contain`, `cover` y `fill`. Precision Engine calcula bounds, selección, drag, escala y rotación con el mismo espacio de coordenadas que el resto del editor.

## Audio

El audio original de vídeo se controla por `volume` y `muted`; la narración Kokoro, grabaciones, música y SFX viven como `AudioTrack` independientes. Esto evita añadir dos veces una pista separada. La mezcla final reutiliza el `ProjectAudio` existente con volumen maestro, solo/mute, fades y ducking.

La separación física de audio se ejecuta mediante el job local FFmpeg del Media Vault y produce un `AudioAsset` independiente. D.3 no destruye ni reemplaza el vídeo origen.

## Proxies y materialización

Los artefactos 360p/480p/720p se guardan como claves IndexedDB en `MediaAsset.proxyKeys`. El canvas resuelve el proxy solicitado a un object URL revocable. El render final usa el origen materializado salvo que un flujo de exportación proporcione explícitamente otro archivo compatible.

Si un snapshot externo sólo contiene `media://`, `scripts/render-project.mjs` termina con un error explícito y solicita exportar/importar el paquete o entregar una ruta renderizable. No se produce un MP4 silenciosamente incompleto.
