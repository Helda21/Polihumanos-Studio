# Evidencia Hito D.2 · 2026-11-18

## Flujo validado

`npm.cmd run media:demo` completó con el servicio en `127.0.0.1:8765` y `.venv-ai`:

- FFmpeg/FFprobe local detectados: n7.1.
- Fixture local: `polihumanos-media-engine-demo-001.mp4`, 2,138,395 bytes.
- FFprobe: MP4/MOV, H.264 + AAC, 1080×1920, 30 fps, 6.016 s, 48 kHz, 2 canales, con audio.
- Jobs `completed`: thumbnail PNG, mosaico SVG, extracción WAV y proxy MP4 360p.
- WAV extraído: 1,155,186 bytes, no vacío.
- Render Remotion `MediaEngineDemo`: 551,094 bytes, no vacío.

La evidencia exacta —incluyendo SHA-256 de origen y artefactos— queda en `output/media-demo/review.json`, que está ignorado por Git y se regenera con el comando anterior.

## Servicios

`GET /health` confirmó:

- `pythonExecutable`: `D:\POLIHUMANOS_IA\.venv-ai\Scripts\python.exe`
- `pythonPrefix`: `D:\POLIHUMANOS_IA\.venv-ai`
- `version`: `0.4.1`
- `mediaEngine.state`: `ready`

## Regresión pendiente de ejecutar en cada cambio

```powershell
npm.cmd run typecheck
npm.cmd test -- --run
npm.cmd run build
npm.cmd run media:demo
npm.cmd run test:e2e
```

No se publican los artefactos ni se incorporan modelos pesados a Git.
