# Phase D6B.7 — Informe de regresión

## Estado del entorno

- Worktree: `D:\POLIHUMANOS_IA-worktrees\studio-ai-video-mvp`
- Rama: `feature/studio-ai-video-mvp`
- HEAD base: `9368eccd69f0f08aae41ae5c7cfcc80110e5811a`
- Commit D6B.7: no creado.
- Dependencias/lockfiles: no modificados por D6B.7.
- Proyecto original: no modificado.

El worktree ya contenía cambios de D5.1/D6B6 y otros cambios locales antes de esta fase. Los documentos y la lista de rutas del checkpoint externo distinguen ese trabajo preexistente del delta D6B.7.

## Pruebas

| Comando o prueba | Resultado |
|---|---:|
| `npm.cmd run typecheck` | PASS |
| `npm.cmd test` | 33/33 archivos, 157/157 tests PASS |
| `npm.cmd run build` | PASS |
| `npx.cmd playwright test e2e/d6b7-aspect-ratio.spec.ts --project=chromium` | 3/3 PASS |
| `npx.cmd playwright test --project=chromium` | 27/28 PASS |
| `git diff --check` | PASS |
| Render Remotion D6B6 fixture, concurrencia 1 | 3/3 PASS |
| FFprobe y decodificación | 3/3 PASS |
| Paridad preview/render | 46/46 PASS |
| Escaneo de luminancia de frames representativos | 46 frames, sin blackLike inesperados |

## Fallo conocido no introducido por D6B.7

El único E2E Chromium restante es:

```text
e2e/ai-video-studio.spec.ts:31
expone las tres voces espanolas, ritmo configurable y preescucha local
```

El botón `Preescuchar voz` permanece deshabilitado y la prueba expira a los 30 s. Este mismo bloqueo Kokoro ya estaba reportado en D6B6. No se cambiaron proveedor, modelo, permisos ni criterios para ocultarlo.

El E2E de interacción del editor que falló inicialmente por la nueva etiqueta de resolución fue corregido con `pointer-events: none` y pasó de forma aislada y en la suite final.

## Artefactos

Ruta raíz:

```text
output/phase6b7-acceptance-final3/
```

Incluye por caso:

- MP4 Remotion;
- `ffprobe.json`;
- `decode.log`;
- `audio-analysis.json`;
- frames representativos;
- contact sheet;
- `validation-result.json`;
- capturas preview/render;
- manifest SHA-256 raíz.

MP4 finales:

| Caso | SHA-256 |
|---|---|
| vertical | `40740AD5822A50F646D0F35FEB0671DF1D89E85F9E65EBDB0C4401939775D210` |
| horizontal | `060EDFAC68F162D7D182D6ABF2D8E8E09DE7787061188462048CEF40AD41D719` |
| cuadrado | `ED0253EDB51F0DBBE3FD5DA0895559DA15C0F10AD316427DDBBA17996370B199` |

La revisión humana debe abrir estos archivos antes de cualquier decisión de integración.

## Decisión

`D6B.7 geometry/parity: PASS.`

`Release candidate: CONDITIONAL / pendiente de revisión humana.`

No se recomienda declarar una suite global completamente verde mientras persista el fallo de preescucha Kokoro. Tampoco se considera completada la aceptación audiovisual hasta que una persona revise los MP4 y sus contact sheets.

