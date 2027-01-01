# Diagnóstico del bloqueo Kokoro

## Clasificación

**Estado: BLOCKED por servicio local no iniciado durante la prueba.** No hay
evidencia de un fallo de modelo o de hashes. Este bloqueo es independiente de
la paridad audiovisual de D6B.7, que se verificó con assets de audio locales
pregrabados.

## Contrato del servicio

El servicio está implementado en `scripts/local-ai-service.py` y debe escuchar
solo en `127.0.0.1:8765`. `scripts/run-local-ai-service.mjs` y
`scripts/studio.mjs` seleccionan, por orden de preferencia, el intérprete
`.venv-ai\Scripts\python.exe`, `POLIHUMANOS_PYTHON` o `python` del sistema.
El servicio elimina `POLIHUMANOS_ALLOW_MODEL_DOWNLOAD` del entorno hijo y no
descarga modelos automáticamente.

Health check esperado:

```text
GET http://127.0.0.1:8765/health
```

El frontend usa `src/lib/localAi.ts`, con URL fija de loopback, y convierte un
fallo de red en `LocalAIRequestError` con estado `offline`. En
`src/components/AIVideoStudio.tsx` el botón `Preescuchar voz` permanece
deshabilitado cuando `status.connection !== "online"`; esto evita simular una
voz que no fue generada por el runtime local.

## Estado observado en D6B.8

| Componente | Resultado |
| --- | --- |
| Python | 3.12.10 en `.venv-ai` |
| `kokoro-onnx` | 0.6.1, versión requerida |
| `onnxruntime` | 1.32.0 |
| FastAPI/uvicorn/numpy/soundfile | Importables en `.venv-ai` |
| Modelo ONNX | Presente y hash válido |
| Voces | Presente y hash válido |
| Voces españolas esperadas | `ef_dora`, `em_alex`, `em_santa` en el manifest verificado |
| Puerto 8765 | Sin listener |
| `/health` | No conectó |
| E2E Chromium | 27/28; falla únicamente la preescucha local |

Archivos oficiales localizados en
`C:\Users\david\AppData\Local\PolihumanosStudio\models\kokoro-82m-onnx-v1.1`:

| Archivo | Tamaño | SHA-256 | Licencia declarada |
| --- | ---: | --- | --- |
| `kokoro-v1.0.fp16.onnx` | 163,527,961 B | `f3a290d384fbb27966d462905c71a46cef9e5fd00516b40df32a0b4afe77ac96` | Apache-2.0 |
| `voices-v1.0.bin` | 28,214,398 B | `bca610b8308e8d99f32e6fe4197e7ec01679264efed0cac9140fe9c29f1fbf7d` | Apache-2.0 según el manifest; revisar avisos antes de redistribuir |

El manifest local declara `model-files-v1.1`, provider `kokoro-onnx 0.6.1`,
Python 3.12.10 y `verified: true`. No se ejecutó ninguna descarga ni se
modificó ese manifest durante D6B.8.

## Dependencias y render

Remotion, su renderer y el compositor Windows `@remotion/compositor-win32-x64-msvc`
4.0.544 están instalados. El compositor contiene `ffmpeg.exe` y `ffprobe.exe`;
ambos no aparecen como comandos en el `PATH` global. Playwright 1.65.1 y
Chromium 1255 están instalados en la caché local de Playwright. Esto explica
por qué el render D6B.7 puede pasar aun cuando `Get-Command ffmpeg` no encuentre
un binario global.

## Flujo de reproducción autorizado

Los siguientes pasos son una recuperación propuesta, no ejecutada en D6B.8:

1. Abrir PowerShell en el worktree aislado y confirmar rama, HEAD y estado.
2. Verificar `.venv-ai\Scripts\python.exe --version` y los dos hashes del
   modelo sin descargar ni reemplazar archivos.
3. Ejecutar `npm.cmd run ai:service` en una terminal dedicada.
4. Confirmar `Invoke-WebRequest http://127.0.0.1:8765/health` y consultar
   `/providers` y `/models`. El provider debe reportar `ready`, no solo
   `online`.
5. Iniciar la interfaz mediante `npm.cmd run studio` en otra terminal o abrir
   el Vite ya levantado por ese comando.
6. Repetir el E2E supervisado y generar un WAV real. Verificar tamaño, duración,
   RMS/peak y que no sea silencioso antes de reproducirlo.

No se debe activar `POLIHUMANOS_ALLOW_MODEL_DOWNLOAD`, solicitar instalación
desde la interfaz ni usar Piper como sustituto en esta fase. Si el servicio
reporta `requires-model`, `blocked` o `not-installed`, la prueba debe quedarse
pendiente y documentar el mensaje exacto.

## Reproducción del fallo

Con el servicio apagado:

```text
1. Ejecutar la suite Chromium.
2. Abrir AI Video Studio.
3. Esperar la carga de voces españolas.
4. Observar que `Preescuchar voz` sigue disabled.
5. La prueba termina por timeout esperando que el botón esté habilitado.
```

Esto es una precondición de entorno ausente, no un motivo para cambiar el
criterio del E2E ni para habilitar una simulación. La recuperación recomendada
es iniciar el servicio correcto y volver a comprobar su estado, no modificar
el frontend.

