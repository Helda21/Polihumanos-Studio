# Phase D6B.8 — Consolidation and release-readiness audit

Fecha de auditoría: 2026-12-30
Worktree auditado: `D:\POLIHUMANOS_IA-worktrees\studio-ai-video-mvp`
Rama: `feature/studio-ai-video-mvp`
HEAD protegido: `9368eccd69f0f08aae41ae5c7cfcc80110e5811a`

## Alcance y límites

Esta fase fue una auditoría de solo lectura sobre la implementación y las
evidencias acumuladas entre Phase 6A y D6B.7. No se modificó código de
producción, `package.json`, `package-lock.json`, el repositorio original, los
snapshots ni los artefactos de render. Los seis documentos de D6B.8 son la
única salida nueva de esta fase.

No se creó commit, merge, reset, stash, clean, push ni despliegue.

## Estado protegido

| Elemento | Resultado verificado |
| --- | --- |
| Worktree aislado | Existe y corresponde a la ruta autorizada |
| Rama/HEAD aislado | `feature/studio-ai-video-mvp` / `9368eccd69f0f08aae41ae5c7cfcc80110e5811a` |
| Cambios sucios antes de crear los documentos D6B.8 | 119 rutas: 24 modificadas y 95 sin seguimiento |
| Proyecto original | `D:\POLIHUMANOS_IA`, rama `feature/v0.2-graphics-editor-pro`, mismo HEAD, 39 cambios previos |
| Divergencia Git entre ramas | 0/0; ambas apuntan al mismo commit confirmado |
| Checkpoint externo D6B.8 | `D:\POLIHUMANOS_IA-phase6b8-baseline-d6b7-20261230-102039` |
| Manifiesto del checkpoint | `integrity-manifest.json`, SHA-256 `9B3B50B53765DF83B08DE69FD9ADA1EBB020C5643211522AB392DEC49C2354BC` |

El checkpoint externo captura las 119 rutas y los hashes del estado previo a
la documentación D6B.8. Después de generar los seis informes, el estado sucio
del worktree aumentará únicamente por esos seis archivos documentales.

## Reconciliación de D6B.7

La evidencia existente es local y verificable:

- Manifiesto de artefactos: `output/phase6b7-acceptance-final3/sha256-manifest.json`.
  SHA-256: `E498004D38DCAEFB5D11341F171E06D11EF8BFB5FC3FC24EFDCAAB644217602A`.
  Contiene 185 entradas; la verificación de integridad reportó 0 entradas
  inválidas.
- Paquete de evidencia: `output/phase6b7-acceptance-final3.zip`.
  SHA-256: `E308776A7E116B8267EF843EAF3747438D4A13F0AF9F6F0DA61A94965921895A`.
- Paridad preview/render: `preview-render-parity-v4.json`, 46/46: vertical
  14/14, horizontal 18/18 y cuadrado 14/14.
- Los tres MP4 tienen streams H.264 y AAC, decodificación completa con código
  0 y audio con RMS no silencioso.

| Caso | Archivo | Tamaño | SHA-256 | Duración | Video | Audio |
| --- | --- | ---: | --- | ---: | --- | --- |
| Vertical | `output/phase6b7-acceptance-final3/spanish-vertical-1080x1920/spanish-vertical-1080x1920.mp4` | 1,740,200 B | `40740AD5822A50F646D0F35FEB0671DF1D89E85F9E65EBDB0C4401939775D210` | 30.187 s | 1080×1920, H.264, 30 fps | AAC, 48 kHz, 2 ch |
| Horizontal | `output/phase6b7-acceptance-final3/english-landscape-1920x1080/english-landscape-1920x1080.mp4` | 2,418,055 B | `060EDFAC68F162D7D182D6ABF2D8E8E09DE7787061188462048CEF40AD41D719` | 47.317 s | 1920×1080, H.264, 30 fps | AAC, 48 kHz, 2 ch |
| Cuadrado | `output/phase6b7-acceptance-final3/square-education-1080x1080/square-education-1080x1080.mp4` | 1,126,039 B | `ED0253EDB51F0DBBE3FD5DA0895559DA15C0F10AD316427DDBBA17996370B199` | 20.587 s | 1080×1080, H.264, 30 fps | AAC, 48 kHz, 2 ch |

Las evidencias demuestran la corrección técnica de la geometría multi-aspecto:
`compositionGeometry.ts` centraliza resolución, transformación lógica y
conversión de puntero; `SceneSvg`, `PreviewCanvas` y Remotion reciben la misma
resolución; y el orden de las capas multimedia es equivalente en preview y
render.

## Resultados de validación disponibles

| Validación | Resultado | Alcance real |
| --- | --- | --- |
| Vitest | 157/157 PASS | 33 archivos |
| TypeScript | PASS | `npm.cmd run typecheck` |
| Build | PASS | Advertencia no bloqueante de chunk > 500 kB |
| E2E específico D6B.7 | 3/3 PASS | Vertical, horizontal y cuadrado |
| Chromium completo | 27/28 PASS | El único fallo es la preescucha Kokoro offline |
| Render Remotion | 3/3 PASS | MP4 vertical, horizontal y cuadrado |
| FFprobe y decodificación | PASS | Metadatos y código de decodificación verificados |
| Frames representativos | PASS muestreado | 46 frames sin `blackLike` inesperado |
| `git diff --check` | PASS | Solo avisos LF/CRLF preexistentes |

La suite no puede llamarse completamente verde mientras el E2E de preescucha
local siga sin su precondición de servicio. Asimismo, la ausencia de
`blackdetect` en el FFmpeg del entorno impide una afirmación frame-a-frame
exhaustiva basada en ese filtro.

## Inventario y dependencias

El detalle exhaustivo está en
[`PHASE6_COMPLETE_CHANGE_INVENTORY.md`](PHASE6_COMPLETE_CHANGE_INVENTORY.md).
La cadena principal de dependencias es:

```text
Project/schema + useStudioStore
        ├── AI Director contracts/planner/orchestration
        ├── EditorView/Timeline/Inspector/SceneSvg
        ├── PreviewCanvas + compositionGeometry
        └── PolihumanosComposition + render-project + evidence scripts
```

La mayor parte del estado es trabajo sin commit acumulado. El checkpoint
previo a D6B.7 contiene 110 rutas; la comparación con el estado actual aisló
16 rutas que cambiaron o aparecieron durante D6B.7. No existe una frontera Git
que permita atribuir cada línea anterior a una fase concreta; el informe
marca esa procedencia como histórica/no demostrable por línea en vez de
inventarla.

## Kokoro y aceptación humana

El runtime local está preparado y los artefactos oficiales están fuera de Git:

- Python `3.12.10` en `.venv-ai`.
- `kokoro-onnx 0.6.1`, `onnxruntime 1.32.0`.
- Modelo `kokoro-v1.0.fp16.onnx`: 163,527,961 B, hash
  `F3A290D384FBB27966D462905C71A46CEF9E5FD00516B40DF32A0B4AFE77AC96`.
- Voces `voices-v1.0.bin`: 28,214,398 B, hash
  `BCA610B8308E8D99F32E6FE4197E7EC01679264EFED0CAC9140FE9C29F1FBF7D`.
- Manifest externo local: `C:\Users\david\AppData\Local\PolihumanosStudio\models\kokoro-82m-onnx-v1.1\manifest.json`, marcado `verified: true`.

No había listener en `127.0.0.1:8765` y la consulta `/health` no conectó.
La causa de la prueba bloqueada es, por tanto, que el Local AI Engine no está
activo durante el E2E; no hay evidencia actual de que falten el modelo o el
runtime. El diagnóstico completo está en
[`KOKORO_BLOCKER_DIAGNOSTIC.md`](KOKORO_BLOCKER_DIAGNOSTIC.md).

La aceptación audiovisual humana de los tres MP4 permanece **PENDING**. Las
métricas de paridad, RMS y FFprobe no sustituyen escuchar el audio y revisar
perceptualmente encuadre, texto, transiciones y sincronía.

## Decisiones D6B.8

| Decisión | Estado | Motivo |
| --- | --- | --- |
| Aceptación técnica de D6B.7 | **GO condicional** | La corrección específica y las evidencias 3-formatos pasan; la suite global aún tiene 1 fallo de Kokoro |
| Aceptación audiovisual humana | **NO-GO / PENDING** | Falta revisión explícita del usuario |
| Integración al proyecto original | **NO-GO** | Hay 20 rutas compartidas y hash-diferentes, además de 39 cambios originales que deben preservarse |
| Implementación de Phase 7 | **NO-GO** | Requiere aprobación posterior, cerrar Kokoro y resolver la estrategia de integración |

No se debe integrar ni publicar desde este estado.

