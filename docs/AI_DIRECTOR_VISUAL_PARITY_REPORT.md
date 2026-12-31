# AI Director — Informe de paridad visual Preview/Render

## Método reproducible

Script: scripts/d6b6-preview-capture.mjs

Para cada Project:

- se inicia el Studio local;
- se inserta el Project en un contexto Chromium aislado;
- se abre Editor audiovisual;
- se captura svg.scene-art, no la tarjeta exterior ni el overlay de resolución;
- se avanza con el control real del PreviewCanvas en pasos de 0.5 s;
- se extrae con FFmpeg un frame Remotion en el tiempo efectivo steps / 2;
- se comparan PNGs por RGB después de reescalar el preview a las dimensiones de la muestra;
- se registran media absoluta, P95 y fracción de píxeles con diferencia mayor a 0.1.

Umbral declarado:

- meanAbsoluteRgb <= 0.15;
- p95AbsoluteRgb <= 0.40;
- fractionAbovePointOne <= 0.35.

No se afirma paridad pixel-perfect; se trata de una medida de consistencia de composición.

## Resultados

| Caso | Muestras | PASS | Resultado |
|---|---:|---:|---|
| Vertical 1080×1920 | 14 | 14 | PASS |
| Horizontal 1920×1080 | 18 | 7 | BUG/BLOCKED |
| Cuadrado 1080×1080 | 14 | 8 | BUG/BLOCKED |

La métrica vertical confirma consistencia en inicios, mitades, cierres, transiciones y subtítulos. Las muestras horizontal y cuadrada que no pasan muestran una diferencia geométrica reproducible, no un error de compresión.

## Causa confirmada

En el código actual:

- PreviewCanvas renderiza el stage con .canvas-stage { aspect-ratio: 9 / 16 }.
- SceneSvg declara viewBox 0 0 100 178.
- Remotion usa la resolución del Project para la composición final.

Por tanto, el preview continúa siendo vertical aunque el Project declare horizontal o square. Esto explica que el SVG capturado por navegador tenga un lienzo alto y el MP4 un lienzo 16:9 o 1:1. Es una regresión/limitación de la composición visual, no un falso positivo de la herramienta de comparación.

D6.6 no corrige esta causa porque la solicitud limita esta fase a aceptación y prohíbe implementar nuevas funcionalidades. La corrección debe diseñarse como un cambio único de geometría compartida y probarse en una fase autorizada aparte.

## Evidencia

- output/phase6b6-acceptance-final3/preview-render-parity-v4.json
- output/phase6b6-acceptance-final3/<caso>/browser-preview-v4/
- output/phase6b6-acceptance-final3/<caso>/render-at-*.png
- output/phase6b6-acceptance-final3/<caso>/contact-sheet.svg
- output/phase6b6-acceptance-final3/sampled-black-scan.json


