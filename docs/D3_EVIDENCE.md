# Hito D.3 · Evidencia local

Fecha de verificación: 2026-11-18. Rama: `feature/v0.2-graphics-editor-pro`. No se modificó `main`, no se publicó ni se desplegó.

## Entrega

- Hybrid Editor con capas `media`, roles, transformaciones, trim de fuente, velocidad, mute/volumen, freeze frame, proxies y keyframes de volumen.
- Media Vault/Library con importación local, drag-and-drop y referencias IndexedDB sin bytes multimedia en `localStorage`.
- Mapeo temporal compartido en `src/lib/mediaTimeline.ts` y split no destructivo.
- Preview browser con object URLs revocables y preview de proxy; composición Remotion con vídeo, imagen, Poli, texto y audio Kokoro.
- Demo reproducible `BUILDING IN PUBLIC — Hybrid Demo 001`, cinco escenas y 35 s verticales.

## Comandos

```powershell
npm.cmd run typecheck
npm.cmd test -- --run
npm.cmd run build
npm.cmd run hybrid:demo
npm.cmd run test:e2e
npm.cmd run studio
```

Resultados registrados durante el hito:

- TypeScript: correcto.
- Vitest: 16 archivos, 45 pruebas correctas.
- Build Vite: correcto.
- Playwright: 5 pruebas E2E correctas.
- Studio: Local AI Engine en `127.0.0.1:8765` y Vite iniciados por un solo comando.
- Kokoro: WAV local no silencioso verificado previamente en D.2 con Python 3.12.10 y `kokoro-onnx 0.6.1`.

## Demo MP4

`npm.cmd run hybrid:demo` genera, bajo `output/` ignorado por Git:

- `hybrid-demo-001-full.mp4`
- `hybrid-demo-001-clean.mp4`
- `hybrid-demo-001-project.json`
- `hybrid-demo-001.srt`
- `hybrid-demo-001-review.json`
- `hybrid-demo-001-frame-180.png`

La verificación FFprobe esperada es 1080×1920, H.264/AAC, 30 fps y aproximadamente 35 s. El full conserva subtítulos burn-in; el clean omite esa capa visual y conserva el audio del proyecto.

## Limitaciones

- El render Remotion externo acepta rutas materializadas y paquetes portables; convierte temporalmente los archivos del paquete y falla con un mensaje explícito si un JSON conserva `media://` sin archivo asociado.
- El preview de vídeo usa `foreignObject`, por lo que su compatibilidad visual depende del navegador.
- La separación de audio produce un asset independiente mediante FFmpeg, pero no implementa aún un mezclador de stems avanzado.
- Grabación, chroma key, eliminación de fondo, efectos, Whisper y publicación permanecen fuera de D.3.
