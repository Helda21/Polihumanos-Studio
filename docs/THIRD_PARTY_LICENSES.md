# Third-party licenses — v0.4.1

## FFmpeg / FFprobe de Remotion

- El motor usa los binarios locales de `@remotion/compositor-win32-x64-msvc` versión `4.0.544` cuando no existe una ruta configurada.
- El paquete declara `SEE LICENSE IN LICENSE.md`; además deben respetarse los avisos y la licencia aplicable de la build FFmpeg antes de redistribuir binarios.
- Los binarios no se copian al repositorio desde este hito: permanecen en `node_modules` y el caché de jobs vive bajo `%LOCALAPPDATA%\PolihumanosStudio\media-engine`.
- El motor no ejecuta shell concatenado: pasa argumentos como lista a `subprocess.Popen(..., shell=False)`.

## Kokoro ONNX

- Runtime `kokoro-onnx==0.6.1`: MIT.
- Modelo Kokoro-82M ONNX y paquete de voces: Apache-2.0 según la documentación del proveedor/modelo.
- Voces españolas integradas: `ef_dora`, `em_alex`, `em_santa`.
- Artefactos usados: release oficial `model-files-v1.1` de `thewh1teagle/kokoro-onnx`.
- `espeakng-loader`, `phonemizer`, ONNX Runtime y demás dependencias conservan sus propias licencias y avisos.

## Piper

El motor `OHF-Voice/piper1-gpl` se mantiene como alternativa futura bajo GPL-3.0. Cada modelo/voz puede tener términos adicionales; no se instala ni se evalúa Piper mientras Kokoro ONNX esté funcionando.

## Política del proyecto

- Los modelos pesados, caches y archivos de terceros permanecen fuera de Git.
- No se descargan voces desde la UI sin autorización explícita.
- No se clonan voces de terceros sin consentimiento.
- Los proveedores externos permanecen deshabilitados sin configuración explícita y credenciales fuera del frontend.
