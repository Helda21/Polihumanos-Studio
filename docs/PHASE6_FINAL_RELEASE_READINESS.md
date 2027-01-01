# Phase 6 — Final release-readiness package

## Artefactos para revisión humana

Los tres MP4 finales están en el paquete D6B.7 y no fueron sobrescritos:

- Vertical: `output/phase6b7-acceptance-final3/spanish-vertical-1080x1920/spanish-vertical-1080x1920.mp4`
  SHA-256 `40740AD5822A50F646D0F35FEB0671DF1D89E85F9E65EBDB0C4401939775D210`.
- Horizontal: `output/phase6b7-acceptance-final3/english-landscape-1920x1080/english-landscape-1920x1080.mp4`
  SHA-256 `060EDFAC68F162D7D182D6ABF2D8E8E09DE7787061188462048CEF40AD41D719`.
- Cuadrado: `output/phase6b7-acceptance-final3/square-education-1080x1080/square-education-1080x1080.mp4`
  SHA-256 `ED0253EDB51F0DBBE3FD5DA0895559DA15C0F10AD316427DDBBA17996370B199`.

Cada carpeta contiene `contact-sheet.svg`, `ffprobe.json`, `decode.log`,
`audio-analysis.json`, capturas del preview y frames representativos del
render. El paquete completo es
`output/phase6b7-acceptance-final3.zip`, SHA-256
`E308776A7E116B8267EF843EAF3747438D4A13F0AF9F6F0DA61A94965921895A`.

## Checklist técnico

| Criterio | Estado | Evidencia/limitación |
| --- | --- | --- |
| Tres formatos | PASS | 1080×1920, 1920×1080, 1080×1080 |
| H.264/AAC | PASS | FFprobe de los tres MP4 |
| Decodificación completa | PASS | `decode.log` vacío y exit code 0 |
| Audio presente/no silencioso | PASS técnico | RMS aproximado -27.90, -27.78 y -27.96 dB; falta escucha humana |
| Preview/render | PASS automatizado | 46/46 comparaciones bajo umbral |
| Frames negros | PASS muestreado | 46 muestras; `blackdetect` no disponible en el FFmpeg local de Remotion |
| Persistencia/edición | PASS en fixture | Move, trim-end, split, JSON save/reload, refs preservadas |
| Typecheck/build/unitarias | PASS | 157/157 unitarias; build PASS |
| E2E Chromium | CONDITIONAL | 27/28; Kokoro offline |
| Contenido editorial | PENDING | Falta revisión humana y faltan dos artefactos de referencia registrados |

## Limitaciones que impiden release

1. La aceptación humana no se ha ejecutado. Los resultados numéricos no
   certifican naturalidad de voz, legibilidad, encuadre, clipping, eco,
   sincronía perceptual ni calidad editorial.
2. La preescucha Kokoro necesita que Local AI Engine esté activo y reportando
   provider listo. El runtime y los modelos están presentes, pero el servicio
   estaba offline en la auditoría.
3. El análisis de frames negros es representativo, no exhaustivo, porque el
   filtro `blackdetect` no está disponible en el binario FFmpeg global ni en el
   compositor usado como herramienta local.
4. `polihumanos-video-source.zip` y
   `Polihumanos_Studio_Anexo_02_Palabras_Que_Despiertan.md` constan como
   artefactos de referencia ausentes en los informes previos; no se fabricó
   contenido para suplirlos.
5. El worktree y el original contienen modificaciones sin commit. No hay un
   commit integrable que pueda servir como unidad de rollback.

## Decisiones independientes

### Aceptación técnica

**GO condicional para D6B.7; NO-GO para “suite global totalmente verde”.** La
geometría, los renders y la paridad pasan sus criterios documentados, pero el
E2E Kokoro permanece fallido por precondición de servicio.

### Aceptación audiovisual humana

**PENDING / NO-GO para release.** Debe ser aprobada explícitamente por el
usuario después de abrir los tres MP4 y revisar los contact sheets.

### Integración al proyecto original

**NO-GO.** Los 20 archivos compartidos difieren y el original tiene 39 cambios
que deben conservarse. La estrategia de integración está separada en
[`PHASE6_INTEGRATION_STRATEGY.md`](PHASE6_INTEGRATION_STRATEGY.md).

### Phase 7

**NO-GO para implementación.** Se puede revisar el roadmap refinado, pero no
se deben comenzar cambios hasta recibir aprobación expresa y cerrar el paquete
de aceptación.

## Aprobación requerida

Para pasar a integración hacen falta, como mínimo:

- revisión humana de los tres videos;
- decisión sobre la evidencia editorial faltante;
- un E2E Kokoro ejecutado con el servicio local real, o una excepción explícita
  documentada;
- una autorización independiente para crear un worktree de integración;
- resolución manual de los 20 conflictos compartidos;
- autorización separada para commit e incorporación.

