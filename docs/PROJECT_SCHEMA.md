# Esquema de proyecto v0.3.3

## Actualización v0.4.0 · almacenamiento multimedia

El contrato actual es `0.4.0`. `migrateProject` conserva proyectos `0.1.0`–`0.3.3` y los lleva a `0.4.0`; no elimina escenas, pistas ni recursos. Los archivos pesados no deben vivir en el JSON persistido del navegador: `ImportedAsset` y `AudioAsset` pueden incluir `storageKey`, y `Project.mediaAssets` registra vídeo/imagen/audio con metadatos y una referencia IndexedDB.

`dataUrl: "media://..."` es una referencia temporal del manifiesto, no un archivo remoto. La aplicación la hidrata desde IndexedDB al iniciar. `Exportar paquete` crea un envoltorio portable con los bytes sólo por acción explícita del usuario; `Importar paquete` remapea las claves al proyecto local.

El archivo editable es JSON versionado. La validación usa `src/lib/projectSchema.ts` con Zod. Los proyectos `0.1.0`–`0.3.2` se migran de forma explícita a `0.3.3` al importarse o recuperarse desde `localStorage`.

## Raíz

```json
{
  "schemaVersion": "0.3.3",
  "id": "project-constitution-001",
  "name": "El derecho de petición",
  "series": "Si la Constitución se viviera",
  "episode": "Episodio 001",
  "format": "vertical",
  "resolution": { "width": 1080, "height": 1920 },
  "fps": 30,
  "duration": 56,
  "scenes": [],
  "characters": [],
  "objects": [],
  "assets": [],
  "audioAssets": [],
  "voiceProfiles": [],
  "audioMix": { "masterVolume": 1, "normalize": true, "ducking": true, "duckingAmount": 0.35, "maxPeak": 0.98 },
  "constitutionArticleIds": ["col-constitution-23"],
  "subtitles": [],
  "audioTracks": [],
  "exportConfig": {
    "format": "mp4",
    "includeSubtitles": true,
    "quality": "standard",
    "includeAudio": true,
    "subtitleConfig": {
      "showInPreview": true,
      "burnIn": true,
      "exportSidecar": true,
      "maxLines": 2,
      "fontSize": 3.8,
      "position": "bottom",
      "style": "dark-box"
    }
  },
  "status": "editing",
  "scriptSource": "",
  "favoriteVoiceIds": [],
  "production": {
    "status": "idea",
    "platform": "YouTube / redes",
    "socialDescription": "",
    "sources": []
  }
}
```

## Escena y cámara

Cada escena tiene un reloj local de `0` a `duration`. Las posiciones son porcentajes del lienzo vertical; `start` y `end` son segundos locales.

```json
{
  "id": "scene-2",
  "number": 2,
  "title": "La solicitud",
  "setting": "office",
  "duration": 10,
  "camera": "medium",
  "cameraConfig": {
    "zoom": 1.05,
    "x": 0,
    "y": 0,
    "motion": "push",
    "intensity": 0.15,
    "keyframes": {
      "zoom": [{ "time": 0, "value": 1 }, { "time": 10, "value": 1.08, "easing": "ease-out" }]
    }
  },
  "transition": "cut",
  "transitionDuration": 0.35,
  "elements": [],
  "subtitles": []
}
```

`transition` acepta `cut`, `fade`, `slide`, `wipe`, `dissolve`, `fade-black` y `fade-from-black`. `transitionDuration` se expresa en segundos y se ajusta al reloj de frames del proyecto; los proyectos anteriores que no lo contienen conservan el valor predeterminado de 0,35 segundos.

Los elementos multimedia pueden declarar `transitionIn: { "type": "dissolve", "duration": 0.35 }`. La propiedad pertenece al clip entrante y representa un solapamiento virtual con el clip visual consecutivo anterior: no mueve `start`/`end`, no cambia `assetId` ni altera `sourceStart`/`sourceEnd`. La duración se limita a los rangos disponibles y a un mínimo de un fotograma; `cut` o la ausencia de la propiedad conservan el comportamiento anterior.

## Elementos, anclajes y contenido

Un elemento puede tener `anchor` para relacionar su punto propio con el punto de un elemento padre. `offsetX` y `offsetY` permiten ajuste manual; `locked` y `visible` controlan la edición y la composición.

```json
{
  "id": "s2-document",
  "kind": "object",
  "assetId": "constitution",
  "name": "Artículo 23",
  "x": 50,
  "y": 90,
  "scale": 0.7,
  "rotation": 0,
  "opacity": 1,
  "layer": 5,
  "start": 1,
  "end": 9,
  "anchor": {
    "enabled": true,
    "parentId": "s2-citizen",
    "parentAnchor": "hand",
    "selfAnchor": "document",
    "offsetX": 0,
    "offsetY": 0,
    "snap": true
  },
  "contentType": "literal",
  "groupId": "group-s2-dialogue",
  "pivot": { "x": 0, "y": 0 },
  "keyframes": {
    "x": [{ "time": 1, "value": 50 }, { "time": 5, "value": 54, "easing": "ease-in-out" }],
    "opacity": [{ "time": 1, "value": 0 }, { "time": 1.4, "value": 1, "easing": "ease-out" }]
  }
}
```

Los tipos editoriales disponibles son `title`, `narration`, `dialogue`, `education`, `literal`, `question`, `source` y `credit`.

Las capas `kind: "text"` pueden declarar geometría y estilo editorial sin tocar la pista de subtítulos:

```json
{
  "kind": "text",
  "text": "Una idea clara",
  "boxWidth": 76,
  "boxHeight": 16,
  "fontFamily": "Space Grotesk, sans-serif",
  "fontSize": 5.1,
  "align": "center",
  "color": "#f8fafc",
  "background": "transparent",
  "padding": 2,
  "letterSpacing": 0,
  "lineHeight": 1.18,
  "entryAnimation": "slide-up",
  "exitAnimation": "none",
  "stylePreset": "headline"
}
```

Las animaciones visuales disponibles son `none`, `fade`, `slide-up`, `slide-left` y `pop`. Las variantes de personaje `poli` y `poli-mini` se expresan en `characters[].variant` como `pro` o `mini`.

## Assets importados

`Project.assets` contiene recursos SVG/PNG/JPG/WebP importados desde Asset Studio. Un recurso importado se usa como `kind: "object"` con su propio `assetId`; no se convierte en un personaje articulado y no comparte el fallback de la biblioteca de personajes.

```json
{
  "id": "asset-hero-image",
  "name": "Referencia visual",
  "category": "image",
  "mimeType": "image/png",
  "dataUrl": "data:image/png;base64,...",
  "createdAt": "2026-11-17T12:00:00.000Z"
}
```

## Audio y voces

`audioAssets` guarda archivos locales importados, grabados o generados, además de duración, sample rate, waveform, pico y detección de silencio cuando están disponibles. Un asset generado puede conservar `jobId`, `voiceId`, `voiceOrigin` (`model`, `profile`, `recording` o `imported`) y `favorite`. `audioTracks` puede referenciar un asset mediante `assetId`, asociarse a `characterId`/`instanceId` para lip-sync por amplitud y conservar volumen, fades, velocidad, pausas, `clipOffset`, solo y mute. `voiceProfiles` conserva proveedor, voz, idioma, velocidad, volumen, licencia, diccionario de pronunciación y personaje asignado. La presencia de un perfil local no implica que exista un runtime TTS instalado.

## Production Studio

`production` registra el flujo editorial sin publicar. `status` puede ser `idea`, `scripted`, `in-production`, `review`, `approved`, `scheduled` o `published` (este último significa publicado manualmente). También puede conservar fecha/plataforma, descripción social, fuentes y `lastRender` con variante, archivo, duración y verificación. Los renders son variantes independientes; no se sobreescriben ni se eliminan desde este contrato.

## Escenas de Recording Studio

`recordingScenes` conserva presets de composición no destructivos. Los campos históricos de posición (`cameraX`, `cameraY`, `cameraScale`) siguen siendo obligatorios; los campos de composición audiovisual son opcionales para que las escenas creadas antes del formato vertical continúen abriendo correctamente.

`aspect` puede ser `horizontal` (16:9), `vertical` (9:16) o `square` (1:1). `cameraFit` distingue `contain` (imagen completa) de `cover` (relleno con recorte proporcional). `cameraZoom`, `cameraCropX` y `cameraCropY` ajustan el recorte sin deformar la fuente; `cameraFullFrame` hace que la cámara ocupe inicialmente todo el canvas y permite reducirla o moverla con el marco interactivo. `screenVisible`, `cameraVisible`, `microphoneEnabled` y `systemAudio` describen las fuentes previstas por el preset, pero no conceden permisos del navegador ni inician una captura.

## Invariantes

- `schemaVersion` debe ser conocido antes de importar.
- Resolución, fps y duración son positivos.
- `opacity` está entre `0` y `1`.
- `end` debe ser mayor que `start`.
- Los identificadores son estables dentro del proyecto.
- Los subtítulos de escena usan tiempo local; los sidecars los convierten a tiempo absoluto.
- El literal constitucional conserva un `sourceUrl` y no se sustituye por texto inventado.

## Migraciones

`migrateProject` convierte versiones anteriores a `0.3.3`, añade assets de audio, perfiles de voz, `audioMix`, `instanceId` por capa, configuración de subtítulos, cámara por defecto, campos de identidad/transformación, metadatos de producción y conserva escenas, elementos y audio existentes. Un archivo con una versión desconocida se rechaza.
