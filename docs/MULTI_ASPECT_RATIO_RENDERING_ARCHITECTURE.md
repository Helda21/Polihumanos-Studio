# Arquitectura de render multi-aspect-ratio

## Decisión

Preview, interacción y Remotion comparten `src/lib/compositionGeometry.ts`. La resolución de `Project` es la fuente de verdad del canvas; el sistema lógico legacy de escenas permanece en 100 × 178 para conservar compatibilidad con proyectos 0.4.0.

## Contrato geométrico

`getCompositionGeometry(resolution)` resuelve:

```text
canvasWidth  = resolution.width
canvasHeight = resolution.height
logicalWidth = 100
logicalHeight = 178
scale        = min(canvasWidth / 100, canvasHeight / 178)
offsetX      = (canvasWidth  - 100 * scale) / 2
offsetY      = (canvasHeight - 178 * scale) / 2
```

El contenido legacy se dibuja con:

```text
translate(offsetX, offsetY) scale(scale)
```

Por tanto:

- 1080 × 1920 conserva el encuadre vertical histórico con letterboxing mínimo.
- 1920 × 1080 mantiene el contenido sin deformación y deja bandas laterales cuando corresponde.
- 1080 × 1080 mantiene el contenido sin deformación y deja bandas laterales o superiores según el viewport.

La misma transformación se utiliza para `logicalToCanvasPoint`, `canvasToLogicalPoint` y `logicalToCanvasRect`. No se introducen conversiones manuales por componente.

## Flujo de preview

1. `PreviewCanvas` lee `project.resolution`.
2. `ResizeObserver` mide el viewport disponible.
3. `fitCompositionToViewport` calcula un rectángulo que conserva la relación de aspecto.
4. `.canvas-stage` recibe el `aspect-ratio` real y el tamaño ajustado.
5. `SceneSvg` usa el viewBox del canvas real y contiene el grupo lógico legacy.
6. Los eventos de puntero se convierten mediante la geometría activa antes de llegar al store.

El overlay de resolución no tiene participación en hit testing.

## Flujo de Remotion

1. `PolihumanosComposition` toma `project.resolution` para la composición.
2. `SceneSvg` recibe la misma resolución y genera el mismo viewBox.
3. `ProjectMedia` calcula la posición del clip en coordenadas lógicas y la transforma al canvas real.
4. Las capas multimedia se montan en una capa explícita, sin depender de la posición accidental de un `foreignObject` dentro del SVG.
5. `OffthreadVideo`, `Img`, subtítulos, cámara y transiciones continúan siendo deterministas respecto al frame.

## Capas multimedia

`renderMediaLayers={false}` significa ahora que el SVG no dibuja el medio. Remotion usa `ProjectMedia` para montar la fuente compatible con el renderer. La preview mantiene `renderMediaLayers=true` y resuelve sus fuentes locales mediante el resolver existente.

Cuando un medio reemplaza el fondo, queda debajo del SVG transparente. Cuando es un clip independiente, se monta sobre la escena. Esta regla evita que un fondo SVG opaco oculte el vídeo y conserva el comportamiento del fixture D6B6.

La prioridad de z entre una capa multimedia independiente y elementos SVG complejos sigue siendo una limitación del modelo actual: la composición se divide entre HTML/Remotion y SVG. Una futura unificación de z debe diseñarse como una evolución del renderer, no como una segunda geometría.

## Compatibilidad

- Resoluciones ausentes usan el viewBox legacy 100 × 178 para thumbnails y proyectos antiguos.
- No se migran los medios, sus bytes, `assetId`, `sourceStart`, `sourceEnd`, posiciones ni duraciones.
- El schema de proyecto no cambia.
- No se agregaron dependencias.
- Los renders no dependen de `requestAnimationFrame` ni de temporizadores aleatorios.

## Límites conocidos

- La composición sigue usando coordenadas lógicas legacy; no existe todavía un modelo de safe areas específico por formato.
- `blackdetect` no está disponible en el FFmpeg local de Remotion.
- La preescucha Kokoro mantiene el fallo E2E preexistente.
- Falta la revisión audiovisual humana para declarar aceptación perceptual.

