# Phase D6B.7 — Informe de paridad visual

## Método

Se reutilizó `scripts/d6b6-preview-capture.mjs` con:

- selector `svg.scene-art`;
- controles reales de preview (`Reiniciar` y `Avanzar`);
- espera de estabilización de 500 ms;
- frame Remotion extraído con FFmpeg en el tiempo efectivo `steps / 2`;
- reescalado del PNG del navegador al tamaño del frame Remotion;
- métricas de diferencia RGB existentes, sin cambiar umbrales.

Umbrales:

- media absoluta RGB ≤ 0.15;
- p95 absoluto RGB ≤ 0.40;
- fracción sobre 0.10 ≤ 0.35.

## Resultado

| Proyecto | Formato | Muestras | Resultado |
|---|---|---:|---:|
| `spanish-vertical-1080x1920` | 1080 × 1920 | 14/14 | PASS |
| `english-landscape-1920x1080` | 1920 × 1080 | 18/18 | PASS |
| `square-education-1080x1080` | 1080 × 1080 | 14/14 | PASS |
| **Total** | 3 formatos | **46/46** | **PASS** |

La evidencia completa está en:

```text
output/phase6b7-acceptance-final3/preview-render-parity-v4.json
```

Cada caso contiene capturas de inicio, mitad y final de escenas, subtítulos y transiciones. Los PNG del navegador y los frames equivalentes están dentro de cada carpeta `browser-preview-v4/`.

## Hallazgo corregido durante la validación

La primera captura D6B.7 obtuvo 14/14 vertical, 18/18 horizontal y 13/14 cuadrado. El caso fallido fue `square-education-1080x1080`, subtítulo `subtitle:9bebeb9c`, tiempo efectivo 2.5 s. El navegador mostraba el clip sintético y el render solo mostraba el fondo y el subtítulo.

La inspección del código comprobó que el SVG de Remotion estaba dibujando el fondo opaco por encima de `ProjectMedia`. Se corrigió el orden de capas y se hizo efectiva la bandera `renderMediaLayers`. Tras regenerar el render completo, el mismo caso pasó y el resultado final fue 46/46.

## Resolución y medios

FFprobe de los renders finales:

- vertical: 1080 × 1920, 30 fps, H.264/AAC;
- horizontal: 1920 × 1080, 30 fps, H.264/AAC;
- cuadrado: 1080 × 1080, 30 fps, H.264/AAC.

Los tres archivos tienen un stream de vídeo y un stream AAC estéreo a 48 kHz. La decodificación completa terminó con código 0.

## Frames negros

`scripts/d6b6-frame-audit.mjs` analizó 46 frames representativos. No encontró frames `blackLike` ni candidatos negros inesperados. El filtro FFmpeg `blackdetect` no está disponible en el binario local de Remotion, por lo que no se declara un análisis exhaustivo frame a frame.

## Revisión humana pendiente

La paridad numérica no sustituye la revisión perceptual. El usuario debe revisar los contact sheets y los MP4, especialmente:

1. el encuadre completo de cada formato;
2. la legibilidad de subtítulos;
3. el inicio y final de cada transición;
4. la presencia y posición de los medios;
5. la sincronía audiovisual y el audio audible.

El resultado técnico no autoriza publicación, despliegue ni integración en el repositorio original.

