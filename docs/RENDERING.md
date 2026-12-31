# Renderización

## Composiciones

La entrada de Remotion es `src/video/Root.tsx`. Registra:

- `PolihumanosClean`: 1080 × 1920, 30 fps, sin subtítulos incrustados.
- `PolihumanosComposition`: 1080 × 1920, 30 fps, con subtítulos incrustados si `subtitleConfig.burnIn` está activo.
- `Poli20Presentation`: 1080 × 1920, 30 fps, 18 s, presentación oficial independiente de POLI 2.0.

Ambas reutilizan `SceneSvg`, por lo que preview y render comparten cámara, anclajes, wrapping de texto y gráficos constitucionales.

## Comandos

```bash
npm run render:clean
npm run render:full
npm run export:demo
npm run verify:media
npm run render:stills
npm run render:poli
```

Para renderizar un proyecto editado, exporta primero el JSON desde `Renderizar snapshot` o `Exportar JSON` y pásalo al worker local:

```bash
npm run render:project -- output/project-constitution-001.json output/project-constitution-001.mp4
```

El worker valida que el snapshot sea un `Project` conocido, lo entrega como `props.project` a `PolihumanosComposition` y conserva la misma evaluación de keyframes, cámara, anclajes, tipografía y assets que el editor.

Salidas principales:

```text
output/polihumanos-episode-001-clean.mp4
output/polihumanos-episode-001-full.mp4
output/polihumanos-episode-001.json
output/polihumanos-episode-001.srt
output/polihumanos-episode-001.vtt
output/polihumanos-episode-001.txt
output/constitution-article-23.json
output/episode-001-frame-60.png
output/episode-001-mosaic.svg
```

`verify-media.mjs` utiliza el `ffprobe.exe` incluido en `@remotion/compositor-win32-x64-msvc` cuando FFmpeg no está disponible en el PATH. Comprueba que los MP4 existan, sean H.264, duren al menos 50 segundos y midan 1080 × 1920.

## Modos de captions

- `PolihumanosClean` entrega el video limpio.
- `PolihumanosComposition` entrega el video con captions cuando `subtitleConfig.burnIn` está activo.
- `exportSidecar` mantiene SRT/VTT/TXT externos con el texto completo; `maxLines` solo limita la caja visual del preview/burn-in.

El episodio demo separa las capas editoriales de texto de `Scene.subtitles`, para que un titular o una fuente no se dupliquen como caption.

## Audio

El proyecto admite pistas locales `voice`, `music` y `effect`, con volumen, velocidad, fades, mute/solo y waveform. Voice Studio conserva assets importados, grabados o generados y los puede añadir a la timeline. Remotion monta únicamente fuentes reales y aplica volumen maestro, normalización preventiva y ducking; `scripts/verify-audio.mjs` rechaza un archivo con stream silencioso.

## Sidecars

Los subtítulos se almacenan localmente por escena y se convierten a tiempo absoluto al exportar. Se generan SRT, VTT y TXT sin perder texto ni introducir elipsis. El MP4 clean permite usar los sidecars externamente; el MP4 full lleva el burn-in.

## Render desde proyectos editados

El botón del editor descarga el snapshot JSON y muestra sus metadatos de resolución, fps, duración y revisión. El render se ejecuta actualmente desde la terminal con `render:project`; el siguiente paso es conectar progreso, errores, audio y sidecars directamente a la interfaz.
