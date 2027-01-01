# AI Voice Naturalness V2

Fecha de validación: 2026-12-23  
Worktree: `D:\POLIHUMANOS_IA-worktrees\studio-ai-video-mvp`  
Rama: `feature/studio-ai-video-mvp`  
Base sin commit: `9368eccd69f0f08aae41ae5c7cfcc80110e5811a`

## Resultado

La generación de voz funciona enteramente en el computador con Kokoro-82M ONNX. Se añadieron selección de voz, control de ritmo conversacional, preescucha WAV, conservación del guion original y ajuste de la duración del proyecto al audio real.

El flujo verificado es:

`AI Video Studio → seleccionar voz → Preescuchar voz → Generar video editable → Exportar MP4 con Remotion`

No se solicitan permisos de cámara, micrófono ni pantalla en este flujo.

## Runtime y voces

- Python: `3.12.10`, en `.venv-ai` del worktree.
- Proveedor: `kokoro-onnx==0.6.1`.
- Modelo: Kokoro-82M ONNX, release local `v1.1`.
- Voces españolas disponibles: `ef_dora`, `em_alex`, `em_santa`.
- Modelos almacenados fuera de Git en `C:\Users\david\AppData\Local\PolihumanosStudio\models\kokoro-82m-onnx-v1.1`.
- Piper no está instalado ni se descargó ningún modelo alternativo.
- No se usaron proveedores externos ni servicios de pago.

## Cambios implementados

- `src/lib/ttsNaturalness.ts`: prepara una copia TTS del guion con espacios, puntuación y pausas conversacionales más claras. El texto del usuario no se sustituye: `AudioAsset.text` conserva el guion original.
- `src/components/AIVideoStudio.tsx`: deduplica las voces por `voiceId`, añade selector, ritmo de voz (`0.85×–1.15×`), preescucha local y validación de señal no silenciosa.
- `src/components/DirectorView.tsx`: reutiliza el mismo preparador de narración para el flujo de Director IA.
- `src/lib/aiVideoPlan.ts`: usa la duración WAV real para escena, personaje, subtítulo, pista y proyecto. La duración solicitada queda como fallback sin audio; con audio, el proyecto termina `0.25 s` después de la voz, limitado a `3–180 s`.
- `src/lib/aiVideoPlan.test.ts` y `src/lib/ttsNaturalness.test.ts`: cubren puntuación, normalización, velocidades y voces más cortas/largas que el objetivo.
- `e2e/ai-video-studio.spec.ts`: comprueba las tres voces y ejecuta una preescucha real de `em_santa` verificando una URL `blob:` en el elemento de audio.

## Muestras comparables

Guion original usado en las tres voces:

> Hola, soy Poli. Hoy quiero hablarte de algo sencillo pero importante: participar también es informarse. Cuando hacemos una pregunta, escuchamos a los demás y cuidamos las decisiones comunes, la ciudadanía deja de ser una palabra bonita y se convierte en una práctica diaria.

Los archivos `raw-*` usan el guion sin cambios a velocidad `1.00×`. Los archivos `processed-*` usan la copia TTS con pausas de puntuación y velocidad común `0.97×`.

Métricas: decodificación mono a 16 kHz; RMS en ventanas de 50 ms; `activeRatio` es la proporción de muestras por encima de `0.008`; las pausas listadas son silencios consecutivos de más de 120 ms.

| Voz | Modo | Duración | RMS | Pico | Activo | Pausas >120 ms |
|---|---|---:|---:|---:|---:|---|
| `ef_dora` | raw | 16.078 s | -25.71 dB | -6.23 dB | 0.6033 | 0.45, 0.35, 0.50, 0.35, 0.30 s |
| `em_alex` | raw | 16.084 s | -24.92 dB | -5.55 dB | 0.6443 | 0.40, 0.30, 0.45, 0.30, 0.15, 0.30 s |
| `em_santa` | raw | 16.415 s | -24.86 dB | -6.33 dB | 0.6375 | 0.40, 0.25, 0.50, 0.35, 0.15, 0.30 s |
| `ef_dora` | processed | 16.423 s | -25.84 dB | -7.30 dB | 0.5942 | 0.45, 0.35, 0.50, 0.35, 0.30 s |
| `em_alex` | processed | 16.437 s | -24.99 dB | -5.41 dB | 0.6350 | 0.40, 0.15, 0.30, 0.45, 0.35, 0.30 s |
| `em_santa` | processed | 16.873 s | -24.81 dB | -5.91 dB | 0.6355 | 0.40, 0.15, 0.30, 0.50, 0.35, 0.15, 0.30 s |

La comparación objetiva favorece usar `em_santa` como primera candidata de Poli por su duración y pausas disponibles, pero esto no sustituye la escucha humana. No se declara resuelta la naturalidad perceptual, pronunciación o entonación únicamente por RMS, duración o proporción activa.

Archivos:

- `output/ai-video-v2/raw-ef_dora.wav`
- `output/ai-video-v2/raw-em_alex.wav`
- `output/ai-video-v2/raw-em_santa.wav`
- `output/ai-video-v2/processed-ef_dora.wav`
- `output/ai-video-v2/processed-em_alex.wav`
- `output/ai-video-v2/processed-em_santa.wav`
- `output/ai-video-v2/naturalness-metrics.json`

## MP4 actualizado

Archivo: `output/ai-video-v2/ai-video-naturalness-v2.mp4`  
SHA-256: `F9CC4057F66EED53D99E285158808D3347168FC9028D443360719EEFEBEC6391`

FFprobe:

- Video: H.264, `1080×1920`, `30/1 FPS`, `519 frames`, `17.300 s`.
- Audio: AAC, estéreo, `48 kHz`, `17.301 s`.
- MP4: `5,782,980` bytes, `17.301 s`.
- Audio decodificado: RMS `-27.92 dB`, pico `-8.91 dB`, `silent=false`.
- FFmpeg local de Remotion decodificó todos los frames y muestras con salida `0`.

El WAV final de `em_santa` duró `17.040 s`; el proyecto se extendió a `17.29 s` (`+0.25 s`) y el render se cuantizó a 30 FPS (`17.30 s`). Esto verifica que escena, subtítulo y pista siguen la duración real y no dejan los 15 segundos solicitados como silencio artificial.

Evidencia visual:

- `output/ai-video-v2/ai-video-studio-v2-exported.png`
- `output/ai-video-v2/frame-0s.png`
- `output/ai-video-v2/frame-8s.png`
- `output/ai-video-v2/frame-16s.png`
- `output/ai-video-v2/naturalness-evidence-manifest.json`

La comprobación visual de `frame-8s.png` confirma texto español con acentos correctos, personaje visible y composición vertical. La primera ejecución automatizada produjo caracteres mal codificados por el transporte del script PowerShell; se descartó como evidencia y se regeneró el MP4 con escapes Unicode explícitos. El archivo entregado corresponde a la segunda ejecución corregida.

## Validaciones

- `npm.cmd run typecheck`: PASS.
- `npm.cmd test -- --run`: PASS, `20` archivos y `65` pruebas.
- `npm.cmd run test:e2e`: PASS, `14/14` Chromium; incluye preescucha real local.
- `npm.cmd run build`: PASS. Vite deja únicamente el aviso conocido de chunk superior a 500 kB.
- `git diff --check`: PASS.
- FFprobe local de Remotion: PASS.
- Decodificación completa de audio y video con FFmpeg local: PASS.
- Preescucha en navegador: PASS; WAV local reproducible, `readyState=4`, duración observada `7.760667 s` en la prueba interactiva.

## Estado protegido

- Studio original: rama `feature/v0.2-graphics-editor-pro`, HEAD `9368eccd69f0f08aae41ae5c7cfcc80110e5811a`; mantiene sus `16` cambios D5.1.
- Checkpoint D5.1-V4: manifiesto SHA-256 `1546947db54b142cd390ae28d312598b3df0468003195b5f185d729854570a2a`; verificación `18/18`.
- Worktree asset-aware de corrección: permanece en `4c9754c6628b7761f9ddb494423904ee0e19e9ca` y limpio.
- El trabajo de V2 permanece sin commit, como se solicitó.

## Cómo probarlo

En PowerShell:

```powershell
Set-Location D:\POLIHUMANOS_IA-worktrees\studio-ai-video-mvp
npm.cmd run studio
```

Abrir `http://127.0.0.1:5173/`, seleccionar **AI Video Studio**, elegir una voz española, ajustar **Ritmo conversacional**, pulsar **Preescuchar voz**, editar el guion si hace falta, pulsar **Generar video editable** y finalmente **Exportar MP4 con Remotion**. El Local AI Engine debe estar escuchando en `127.0.0.1:8765`; el flujo no activa dispositivos físicos.

## Pendientes honestos

1. La selección definitiva de la voz requiere revisión auditiva humana del usuario; las métricas no prueban por sí solas naturalidad, pronunciación ni entonación.
2. No se evaluó Piper porque no está instalado y no se autorizó descargar otro modelo.
3. El build conserva el aviso de chunk grande; no afecta la ejecución ni la exportación.
