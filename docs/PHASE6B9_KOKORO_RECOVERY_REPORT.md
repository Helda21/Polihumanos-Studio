# Phase D6B.9 — Local AI Engine recovery and Kokoro acceptance

Fecha: 2026-12-30  
Worktree: `D:\POLIHUMANOS_IA-worktrees\studio-ai-video-mvp`  
Rama: `feature/studio-ai-video-mvp`  
HEAD: `9368eccd69f0f08aae41ae5c7cfcc80110e5811a`

## Protección

El estado inicial fue rama correcta, HEAD correcto, 125 rutas sucias en el
worktree aislado y 39 rutas sucias en `D:\POLIHUMANOS_IA`. No se modificó
código, configuración, lockfile, modelo ni dependencia. No se creó commit ni
se usaron `reset`, `clean` o `stash`.

Checkpoint externo creado antes de cerrar la fase:

- Ruta: `D:\POLIHUMANOS_IA-phase6b9-baseline-20261230-152900`
- Manifiesto: `integrity-manifest.json`
- SHA-256: `8469E7E2016F6464FA0B1C4CCE7521633815F18118A2E75D700E46D98D666718`
- Worktree aislado registrado: 125 rutas.
- Proyecto original registrado: 39 rutas.

## Causa encontrada

La causa del bloqueo D6B.8 era operacional: el Local AI Engine no estaba
escuchando en `127.0.0.1:8765`, aunque el runtime, el provider y los archivos
del modelo ya estaban instalados y verificados. No fue necesario instalar,
descargar, cambiar firewall ni habilitar permisos externos.

El comando existente funcionó sin cambios:

```powershell
Set-Location D:\POLIHUMANOS_IA-worktrees\studio-ai-video-mvp
npm.cmd run ai:service
```

El proceso seleccionó:

```text
D:\POLIHUMANOS_IA-worktrees\studio-ai-video-mvp\.venv-ai\Scripts\python.exe
Polihumanos Local AI Engine 0.4.1
http://127.0.0.1:8765
```

## Estado del servicio

| Comprobación | Resultado |
| --- | --- |
| `/health` | HTTP 200 |
| Host/puerto | `127.0.0.1:8765` |
| Python | 3.12.10 |
| `kokoro-onnx` | 0.6.1 |
| `onnxruntime` | 1.32.0 |
| Provider `local-kokoro` | `ready` |
| Modelo | `active`, `compatible` |
| Voces | `ef_dora`, `em_alex`, `em_santa` |
| Modelo/voces SHA-256 | Verificados contra `model-files-v1.1` |
| Piper | `not-installed`; no se evaluó como sustituto |
| Media engine | `ready`, FFmpeg/FFprobe nativos de Remotion |

La interfaz y el exportador quedaron disponibles en `127.0.0.1:5173` y
`127.0.0.1:8787`, respectivamente. `npm.cmd run studio` detectó el servicio
Kokoro ya activo y no inició una segunda instancia.

## Validación funcional

- E2E específico `e2e/ai-video-studio.spec.ts`: **3/3 PASS**.
- La prueba seleccionó una voz española, esperó que el botón se habilitara,
  generó una preescucha real y encontró un `blob:` de audio.
- Reproducción Chromium adicional: `audio.play()` resolvió, `paused=false`,
  `readyState=4`, duración 10.078667 s y `currentTime=0.646489` s después de
  700 ms.
- La prueba de error de provider Piper respondió HTTP 409 con
  `provider_not_ready`; no se ocultó la indisponibilidad.

## Muestras generadas

Se generaron mediante `POST /generate` y se descargaron mediante
`GET /audio/{jobId}?format=wav`, sin mocks:

| Muestra | Voz | Duración | WAV | RMS | Pico | Clipping |
| --- | --- | ---: | --- | ---: | ---: | --- |
| `spanish-ef-dora.wav` | `ef_dora` | 7.453 s | 24 kHz, mono, PCM-16 | -25.71 dB | -6.29 dB | 0 samples ≥ 0.999 |
| `english-em-alex.wav` | `em_alex` | 7.094 s | 24 kHz, mono, PCM-16 | -24.80 dB | -7.80 dB | 0 samples ≥ 0.999 |

Evidencia:

```text
output/phase6b9-kokoro-acceptance-20261230/
├── spanish-ef-dora.wav
├── english-em-alex.wav
├── audio-analysis.json
├── spanish-ef-dora.ffprobe.json
├── english-em-alex.ffprobe.json
├── generation-summary.json
└── sha256-manifest.json
```

Hashes:

- `spanish-ef-dora.wav`: `DABA811FD4007C5C5C7311BF967287241A7BFB2DC03DFE10D40417568EFB17EA`
- `english-em-alex.wav`: `FA95F3379C10300D11B2DF50F938B436A3EEF07B535B1113B6BF0EC8B2AD468D`

El análisis confirma `silent=false`, RMS no nulo y ausencia de clipping por
el umbral usado. Esto demuestra generación técnica y audibilidad de señal; no
es una aprobación subjetiva de naturalidad, acento o calidad editorial.

## Integración de AI Video Studio

El recorrido de interfaz alcanzó la materialización correcta:

```text
Video V3.1 generado con 3 escenas, 3 subtítulos por frase y audio WAV real (10.08 s).
Proyecto: Participación ciudadana con Poli en la universidad
Voz: 1 asset(s) WAV
Subtítulos: Frases medidas con Kokoro
Dirección: 3 escenas · 3 fragmentos · transiciones automáticas
```

El asset generado se incorporó al proyecto editable. La exportación iniciada
desde el botón `Exportar MP4 con Remotion` quedó bloqueada por un defecto
preexistente del lanzador HTTP: `scripts/ai-video-export-server.mjs` ejecuta
`node scripts/render-project.mjs` sin `--import tsx/esm`. Node falla antes de
Remotion con:

```text
ERR_MODULE_NOT_FOUND: Cannot find module
'.../src/lib/mediaTimeline' imported from
'.../src/lib/projectRenderReadiness.ts'
```

No se generó un MP4 de esta prueba ni se modificó el lanzador. La causa y la
ruta mínima que necesitarían autorización están documentadas; no se presenta
como PASS la exportación de AI Video Studio.

## Regresiones

| Validación | Resultado |
| --- | --- |
| Vitest | **157/157 PASS**, 33 archivos |
| Typecheck | **PASS** |
| Build | **PASS**; advertencia de chunk > 500 kB |
| E2E Chromium completo | **28/28 PASS** con Kokoro activo |
| `git diff --check` | **PASS**; solo avisos LF/CRLF preexistentes |
| Proyecto original | Rama, HEAD y 39 cambios conservados |
| Commit/merge/deploy | No realizados |

## Decisión final

| Área | Estado |
| --- | --- |
| Local AI Engine | **PASS** |
| Kokoro disponible | **PASS** |
| Generación española | **PASS técnico** |
| Generación inglesa | **PASS técnico con limitación** |
| Preescucha y reproducción | **PASS** |
| Integración de asset en AI Video Studio | **PASS** |
| Exportación AI Video Studio → MP4 | **BLOCKED** por loader ESM del exportador |
| Unitarias/typecheck/build | **PASS** |
| Chromium E2E | **28/28 PASS** |
| Release técnico de Phase 6 | **CONDICIONAL** |
| Aceptación audiovisual humana | **PENDING** |
| Phase 7 | **NO iniciada** |

