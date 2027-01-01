# AI Director — Integración de preview y render

## Fuente de verdad

El proyecto materializado sigue siendo un `Project` nativo de Polihumanos Studio. Las escenas, elementos, `ImportedAsset`, `MediaAsset`, `AudioAsset`, `AudioTrack`, subtítulos y configuración de exportación son los mismos que usa el editor manual.

La cadena ejecutada en D6B.5 fue:

1. `adaptStructuredScriptToProposal` crea una propuesta determinista.
2. `buildDirectorAssetCatalog` expone los recursos locales.
3. `createMultimediaManifest` crea asignaciones explícitas.
4. `createMaterializationPlan` genera el proyecto editable.
5. `createMaterializationApproval` y `applyMaterializationPlanToProjects` exigen la aprobación del usuario y preservan el proyecto fuente.
6. `scripts/render-project.mjs` clona el snapshot, materializa recursos y ejecuta `Root.tsx`/`PolihumanosComposition`.

## Materialización de recursos

Los fixtures de audio se guardan en el snapshot como `media://...` y en `snapshot.files` como data URL. El script de render los escribe temporalmente en `public/render-media`, cambia el `AudioAsset.dataUrl` del clon y actualiza el `AudioTrack.source` asociado por `assetId`. Al finalizar elimina esos archivos temporales.

Un `media://` no materializado, una referencia inexistente, un rango de origen inválido o audio marcado silencioso bloquean el render antes de Remotion.

## Compuerta de preparación

`validateProjectRenderReadiness(project, { rendererAvailable })` devuelve:

- `ok`.
- `errors` con `code`, `path`, mensaje y acción correctiva.
- `warnings` para situaciones revisables, como ausencia de pistas de audio.
- `durationInFrames` y streams esperados.

La función es pura: el test correspondiente verifica que el objeto original permanece igual.

## Resoluciones verificadas

| Caso | Resolución | FPS | Duración renderizada | Streams |
|---|---:|---:|---:|---|
| `vertical-1080x1920` | 1080×1920 | 30 | 32.235 s | H.264 + AAC |
| `landscape-1920x1080` | 1920×1080 | 30 | 21.845 s | H.264 + AAC |

El render se inició exclusivamente por acción explícita del script de validación; aprobar la propuesta no dispara un render en la interfaz.

