# Guía de inicio del Local AI Engine

## Requisitos ya verificados

- Worktree: `D:\POLIHUMANOS_IA-worktrees\studio-ai-video-mvp`
- Python: `.venv-ai\Scripts\python.exe`, versión 3.12.10
- `kokoro-onnx`: 0.6.1
- Modelo y voces: `%LOCALAPPDATA%\PolihumanosStudio\models\kokoro-82m-onnx-v1.1`
- Servicio: loopback `127.0.0.1:8765`
- No se requiere cámara, micrófono ni pantalla para TTS.

## Inicio recomendado

Terminal 1 — Local AI Engine:

```powershell
Set-Location D:\POLIHUMANOS_IA-worktrees\studio-ai-video-mvp
npm.cmd run ai:service
```

Debe aparecer `Uvicorn running on http://127.0.0.1:8765`.

Terminal 2 — Studio completo:

```powershell
Set-Location D:\POLIHUMANOS_IA-worktrees\studio-ai-video-mvp
npm.cmd run studio
```

El lanzador comprueba primero el servicio existente. Si ya está activo, no
crea otra instancia. Abre:

```text
http://127.0.0.1:5173/
```

El exportador local, cuando su pipeline está operativo, escucha en:

```text
http://127.0.0.1:8787/health
```

## Comprobaciones

```powershell
Invoke-WebRequest -UseBasicParsing http://127.0.0.1:8765/health
Invoke-WebRequest -UseBasicParsing http://127.0.0.1:8765/providers
Invoke-WebRequest -UseBasicParsing http://127.0.0.1:8765/models
```

El provider `local-kokoro` debe mostrar `state: ready` y el modelo debe
mostrar `state: active` o compatible. Si indica `requires-model`, `blocked` o
`not-installed`, no se debe habilitar la preescucha manualmente ni descargar
nada sin una autorización específica.

## Uso en la interfaz

1. Abrir **AI Video Studio**.
2. Esperar el catálogo de tres voces españolas.
3. Seleccionar una voz local.
4. Pulsar **Preescuchar voz**.
5. Confirmar que aparece el control de audio y que el WAV tiene duración.
6. Para generar un proyecto editable, pulsar **Generar video V3.1 editable**.
7. Verificar `1 asset(s) WAV` y `Frases medidas con Kokoro` en el panel de
   trazabilidad.

## Apagado seguro

En cada terminal que se haya iniciado para esta sesión, pulsar `Ctrl+C` y
esperar a que termine el proceso. Primero puede cerrarse `npm.cmd run studio`
y después `npm.cmd run ai:service`. No usar `taskkill` sobre PID no verificados
ni detener procesos de otros worktrees.

## Limitación conocida de exportación

La exportación desde AI Video Studio puede fallar antes de Remotion si el
servidor HTTP lanza `scripts/render-project.mjs` sin el loader ESM de `tsx`.
El error aparece como `ERR_MODULE_NOT_FOUND` para `src/lib/mediaTimeline`.
Esta fase no lo corrige. Para corregirlo se necesitaría una autorización de
escritura independiente sobre el lanzador de exportación/render, seguida de
typecheck, unitarias, build y un render real con FFprobe.

