# AGENTS.md — Polihumanos Studio v0.3.3

## Objetivo

Construir una herramienta de producción audiovisual educativa, independiente y no partidista. Prioriza claridad, dignidad humana, pensamiento crítico y reproducibilidad.

## Reglas de desarrollo

- Mantén TypeScript estricto y ejecuta `npm run typecheck` antes de entregar.
- Cada modificación de `Project` debe reflejarse en `src/lib/projectSchema.ts` y `docs/PROJECT_SCHEMA.md`.
- Las animaciones dependen de `time`/frame de Remotion, nunca de temporizadores aleatorios.
- Los personajes y objetos principales son assets SVG propios.
- No pongas claves API, tokens ni archivos privados en el repositorio.
- No presentes una simulación como render. El MP4 debe venir de Remotion y verificarse en disco.
- El texto constitucional debe conservar fuente, estado de verificación y separación entre literal y explicación editorial.
- En contenidos históricos usa tratamiento documental y respetuoso.
- Las API de IA viven detrás de adaptadores server-side cuando se implementen.
- El motor de precisión debe mantener un solo origen para matrices de cámara, bounds y pivotes; no añadas conversiones manuales paralelas en componentes.
- Voice Studio debe declarar si una capacidad es local, requiere permiso del navegador o necesita un proveedor/modelo que no está instalado.
- No instales modelos TTS grandes ni introduzcas costes externos como parte de una iteración local.
- El Local AI Engine escucha solo en `127.0.0.1`; los modelos se guardan fuera de Git y no se descargan sin autorización explícita.
- El render de audio solo monta fuentes reales y `verify-audio.mjs` debe rechazar streams silenciosos.

## Verificación mínima

```bash
npm run typecheck
npm test
npm run build
npx playwright test
npm run render:clean
npm run render:full
npm run export:demo
npm run verify:media
```

## Estructura

- `src/components`: interfaz y editor.
- `src/data`: biblioteca, demo y fuentes.
- `src/store`: estado local.
- `src/lib`: utilidades, anclajes, tipografía y validación.
- `src/video`: Remotion.
- `scripts`: exportación y verificación.
- `docs`: contratos y notas técnicas.
- `output`: archivos generados localmente e ignorados por Git.

## Estado v0.3.3

La rama `feature/v0.2-graphics-editor-pro` contiene Precision Engine + Poli Mini independiente + Local AI Engine + Voice Studio Pro + Director/Production Studio. La generación TTS real queda condicionada a un runtime/modelo local verificado; el lip-sync es amplitud suavizada con comportamiento determinista y los visemas/vídeo PiP siguen pendientes.
