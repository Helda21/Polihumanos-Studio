# Local AI Engine — v0.3.3

El motor local escucha únicamente en `127.0.0.1:8765`. `npm.cmd run ai:service` selecciona `.venv-ai\Scripts\python.exe` cuando existe y elimina explícitamente `POLIHUMANOS_ALLOW_MODEL_DOWNLOAD` antes de iniciar el servicio.

## Runtime instalado

- Python 3.12.10 en `.venv-ai`; Python 3.14 del sistema permanece intacto.
- `kokoro-onnx==0.6.1` con ONNX Runtime CPU.
- `fastapi==0.162.2`, `uvicorn==0.40.0`, `soundfile==0.14.0` y dependencias compatibles.
- Dependencias fijadas en [requirements-ai.txt](/D:/POLIHUMANOS_IA/scripts/requirements-ai.txt).

Para reconstruir el entorno sin tocar Python 3.14:

```powershell
py -3.12 -m venv .venv-ai
.\.venv-ai\Scripts\python.exe -m pip install -r scripts\requirements-ai.txt
```

## Artefactos oficiales verificados

Los archivos viven fuera de Git, por defecto en `%LOCALAPPDATA%\PolihumanosStudio\models\kokoro-82m-onnx-v1.1`:

- `kokoro-v1.0.fp16.onnx`: 163,527,961 bytes, SHA-256 `f3a290d384fbb27966d462905c71a46cef9e5fd00516b40df32a0b4afe77ac96`.
- `voices-v1.0.bin`: 28,214,398 bytes, SHA-256 `bca610b8308e8d99f32e6fe4197e7ec01679264efed0cac9140fe9c29f1fbf7d`.
- Release oficial: `model-files-v1.1`.
- Fuentes: [modelo ONNX](https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.1/kokoro-v1.0.fp16.onnx) y [voces](https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.1/voices-v1.0.bin).
- Manifiesto local generado por `npm.cmd run verify:kokoro`: `manifest.json` junto a los archivos del modelo.

El catálogo expone las voces españolas oficiales `ef_dora`, `em_alex` y `em_santa`. El servicio comprueba hashes antes de declarar el proveedor `ready`.

## Contrato

- `GET /health`: versión, runtime, host, rutas y hardware.
- `GET /providers`: proveedor, versión exacta, runtime, voces y estado real.
- `GET /models`: catálogo, tamaños, licencia, compatibilidad, hashes y estado.
- `POST /models/{id}/verify`: recalcula integridad y dependencias.
- `POST /models/{id}/activate` / `deactivate`: cambia el proveedor activo en el estado local.
- `POST /models/{id}/install`: exige autorización explícita y la variable temporal; con el modelo ya verificado devuelve el estado actual, y no descarga automáticamente.
- `POST /generate`: crea un job solo si el proveedor está listo.
- `GET /jobs/{id}` y `POST /jobs/{id}/cancel`: progreso y cancelación.
- `GET /audio/{id}`: entrega el WAV después de validar duración, tamaño, pico y silencio.

La API no recibe claves, no expone una interfaz pública y no descarga modelos automáticamente. La variable `POLIHUMANOS_ALLOW_MODEL_DOWNLOAD=1` se usa solo durante una instalación explícitamente autorizada y queda eliminada al finalizar.

## Comandos

```powershell
Set-Location D:\POLIHUMANOS_IA
npm.cmd run verify:kokoro
npm.cmd run ai:service
```

Para iniciar frontend y motor juntos:

```powershell
npm.cmd run studio
```
