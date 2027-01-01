# Copia privada y exclusiones

Esta entrega no publica, despliega ni configura un remoto automáticamente. En la copia verificada no había salida en `git remote -v`; el trabajo permanece en la rama `feature/v0.2-graphics-editor-pro`.

## Crear una copia privada

1. Crea manualmente un repositorio privado vacío en GitHub.
2. Añade el remoto que corresponda a tu cuenta:

```powershell
git remote add origin git@github.com:TU_USUARIO/polihumanos-studio.git
git push -u origin feature/v0.2-graphics-editor-pro
```

3. Revisa `git status` y `git diff --cached` antes de cada push.

## Qué no debe entrar

- `.venv-ai`, `node_modules`, archivos `.env`, tokens, claves privadas y certificados.
- Modelos ONNX, packs `.bin`, archivos fuente de Kokoro/Piper y cachés de audio.
- Grabaciones, WAV/MP3, MP4, WebM y otros renders generados localmente.

Los modelos oficiales de Kokoro viven en `C:\Users\david\AppData\Local\PolihumanosStudio\models`; el caché de audio vive en la misma raíz local. Si se comparte un render, se comparte como artefacto externo y se conserva el proyecto JSON sin incrustar secretos.
