# Evidencia Hito D.4

Fecha: 2026-11-18 · rama `feature/v0.2-graphics-editor-pro` · proyecto `D:\POLIHUMANOS_IA`.

## Hotfix v0.4.3.1

La causa reproducible de la pantalla negra era estructural: el compositor consultaba `cameraVideoRef` y `screenVideoRef`, pero no existían elementos `<video>` renderizados para recibir las `MediaStream`. El hotfix añade esos elementos, `srcObject`/`play()` explícitos, espera de metadata y fotogramas, diagnóstico temporal por fuente y bloqueo de REC hasta contar con una composición válida.

La prueba E2E con flags de Chromium para cámara, micrófono y pantalla sintéticos verificó dimensiones del canvas, más de cero colores, píxeles no vacíos, frames de pantalla y cámara, estado `Grabando`, persistencia en Media Vault, reproducción con `videoWidth > 0` y apertura en Hybrid Editor.

## Entregado

- Vista `Recording Studio` en la navegación de `StudioApp`.
- `src/lib/captureEngine.ts`: permisos explícitos, estados, dispositivos, MIME, mezcla de audio, limpieza y hash.
- `src/components/RecordingStudio.tsx`: fuentes, visor canvas, PiP, plantillas, teleprompter, controles de grabación, biblioteca e integración con Hybrid Editor.
- `src/lib/recordingComposition.ts`: plantillas, capas y límites de precisión.
- `MediaAsset.recording`, `Project.teleprompterScripts` y `Project.recordingScenes` como campos opcionales compatibles con el esquema 0.4.0.
- Conversión MP4 mediante el job `convert` del Local AI Engine; el original se conserva.
- El checkbox `Incluir mixer del proyecto` reutiliza las pistas `AudioTrack` locales respetando mute/solo y volumen maestro; la grabación dispone además de reproducir y descargar desde Media Vault.

## Regresión automatizada

```text
npm.cmd run typecheck       PASS
npm.cmd test -- --run       PASS · 18 archivos · 52 pruebas
npm.cmd run build           PASS
npm.cmd run test:e2e        PASS · 7 pruebas
npx playwright test e2e/recording.spec.ts --project=chromium PASS · fuentes sintéticas, canvas no vacío, persistencia, reproducción y Hybrid Editor
npm.cmd run recording:demo  PASS · WebM sintético 4.008 s → Remotion MP4 H.264/AAC 4.011 s
npm.cmd run media:demo      PASS · MP4 H.264/AAC 6.016 s, WAV extraído y artefactos FFmpeg
npm.cmd run hybrid:demo     PASS · MP4 full/clean H.264/AAC 35.008 s, 1080×1920
npm.cmd run verify:kokoro   PASS · kokoro-onnx 0.6.1, Python 3.12.10, hashes verificados
```

La prueba E2E de Recording Studio confirma que navegar a la vista no dispara permisos. La prueba unitaria de Capture Engine simula permiso de pantalla denegado y exige un error explícito; no hay fallback oculto.

La captura sintética generó `output/recording-hotfix-preview.png`; la inspección visual confirma pantalla verde recibida, cámara PiP visible, título y controles, en lugar de un canvas negro. Esta evidencia y los vídeos de demo permanecen fuera de Git.

`output/recording-demo-001-review.json` registra el demo reproducible `BUILDING IN PUBLIC — Recording Demo 001`: fuente WebM VP9/Opus de 1280×720, audio sinusoidal sintético, bundle portable, render Remotion MP4 H.264/AAC y tamaños no vacíos. El script usa sólo artefactos locales ignorados por Git.

## Manual autorizado

En Chrome/Edge sobre Windows: habilitar pantalla + cámara + micrófono, pulsar `Probar fuentes`, seleccionar una superficie en el diálogo nativo, comprobar resolución/FPS, grabar unos segundos, hablar, pausar, reanudar y finalizar. Verificar que el asset aparece en Media Vault, que el hash y tamaño son mayores que cero, que la reproducción tiene audio no silencioso y que `Abrir en Hybrid Editor` crea una capa media. Pulsar “Dejar de compartir” durante una prueba separada para confirmar finalización segura.

No se adjuntan grabaciones personales ni modelos pesados al repositorio. Las salidas de demo viven en `output/` y están ignoradas por Git.

## Limitaciones conocidas

- El audio del sistema depende de la superficie que el navegador ofrezca.
- La persistencia de chunks es una escritura final única; no se promete recuperación tras cierre abrupto en sesiones largas.
- La conversión MP4 necesita que Local AI Engine/FFmpeg esté disponible; el WebM original sigue siendo válido si el servicio está offline.
- No hay publicación, streaming, eliminación de fondo, chroma key avanzado, Whisper ni servicios de pago.
