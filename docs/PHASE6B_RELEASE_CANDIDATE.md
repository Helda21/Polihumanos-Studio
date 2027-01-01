# Phase 6B — Release Candidate

## Estado

**NO-GO para release audiovisual.**

Estado técnico: **PARTIAL**.  
Estado de revisión humana: **PENDING HUMAN REVIEW**.  
Estado de integración: no autorizado; no se creó commit.

## Lo que sí está listo

- Contratos y validación determinista.
- Planificación de escenas.
- Asignación multimedia con aprobación explícita.
- Materialización a Project nativo.
- Persistencia estructural y edición no destructiva de clips en la prueba de aceptación.
- Render Remotion local.
- MP4 vertical, horizontal y cuadrado con FFprobe válido.
- Audio AAC con RMS no silencioso.
- Evidencia reproducible y hashes.
- Suite unitaria, typecheck y build verdes.

## Lo que impide llamar al candidato release

- Paridad PreviewCanvas/Remotion falla para horizontal y square por el stage fijo 9:16.
- Kokoro offline sigue sin aceptación real.
- Falta la revisión humana de los tres videos, audio, subtítulos y transiciones.
- La revisión automática de negros es muestreada porque falta blackdetect.
- No se validó el contenido editorial contra los artefactos de referencia ausentes.

## Archivos D6B.6 añadidos

- scripts/d6b6-acceptance.mjs
- scripts/d6b6-preview-capture.mjs
- scripts/d6b6-frame-audit.mjs
- src/lib/d6b6Acceptance.test.ts
- los seis informes D6B.6 y el roadmap propuesto de Phase 7.

El resto del estado sucio del worktree es preexistente a D6B.6 y quedó conservado. No se modificó el Studio original.

## Recomendación

No integrar ni publicar. Solicitar una fase autorizada para:

1. corregir la geometría responsive compartida de PreviewCanvas/SceneSvg;
2. repetir la paridad para 9:16, 16:9 y 1:1;
3. habilitar y probar Kokoro local en un entorno controlado;
4. obtener revisión audiovisual humana;
5. ejecutar el paquete de release solamente después de cerrar esos bloqueos.


