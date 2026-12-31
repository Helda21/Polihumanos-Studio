# Precision Engine v0.3

El editor trabaja en cuatro espacios explícitos: pantalla, SVG del visor, composición y coordenadas locales del asset.

- `src/lib/precision.ts` centraliza la cámara, sus transformaciones e inversas.
- El arrastre usa `getScreenCTM().inverse()` cuando el navegador lo ofrece; por eso zoom del visor, zoom de cámara, escala y rotación no se suman dos veces.
- `elementTransform()` es compartido por el render del elemento, los handles y el overlay de depuración.
- `data-element-id` identifica la capa; `instanceId` identifica la instancia concreta y `assetId` identifica el asset reutilizable.
- El overlay DBG solo se monta con `editorMode`; nunca entra en Remotion.

## Poli Mini

Poli Mini tiene `variant: "mini"`, bounds locales propios y el mismo pivote de suelo que Poli Pro. El rig SVG usa un wrapper alrededor del pivote `(60, 169)` y un head Mini distinto; no depende del desplazamiento antiguo `translate(24 32) scale(.6)`.

## Interacción

El visor admite selección individual, Shift/Ctrl/Cmd para selección múltiple, selección por rectángulo, handles de escala/rotación, alineación, distribución, snap a guías, reset, bloqueo y avisos de fuera de bounds. Las flechas mueven capas (`Shift` acelera), `Space` reproduce/pausa, `F` centra el zoom, `Delete` elimina, `Escape` cancela y `Ctrl/Cmd+D` duplica.

## Límites conocidos

La distribución usa el punto de anclaje de cada capa y no todavía el contorno geométrico de grupos. El cálculo de fuera de bounds es una advertencia editorial; la exportación no recorta automáticamente la capa.
