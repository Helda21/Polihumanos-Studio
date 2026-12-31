# Phase 7 — Roadmap refinado

Este roadmap reemplaza únicamente la priorización de
`docs/PHASE7_PROPOSED_ROADMAP.md`; no implementa Phase 7 ni concede permisos
para modificar código.

## Principios

- El `Project` editable y el timeline actual siguen siendo la fuente de
  verdad; no se crea un segundo editor.
- La IA produce propuestas y componentes editables, nunca un MP4 plano como
  única representación.
- El modo determinista local permanece disponible sin internet ni proveedor
  externo.
- Cada proveedor declara capacidades, licencia, ubicación, costos y estado
  antes de ejecutar un trabajo.
- La generación y sus assets pasan por revisión humana y validación técnica.

## D7.0 — Capabilities y preflight de proveedores

**Objetivo:** crear un registro provider-neutral de capacidades, versión,
runtime, modelo, licencia, disponibilidad, límites y costos estimados.

**Reutilización:** `localAi.ts`, `LocalAIManager.tsx`, `local-ai-service.py`,
`aiDirectorContracts.ts` y los estados ya existentes.

**No debe hacer:** descargar modelos, activar cloud por defecto o habilitar un
botón si la capacidad no está lista.

**Pruebas:** estados offline/ready/blocked, provider equivocado, modelo
ausente, versión incompatible, ausencia de secrets, y persistencia sin tokens.

**Aceptación:** el usuario ve una explicación honesta antes de iniciar una
tarea; Kokoro puede declararse `ready` únicamente con runtime, artefactos y
health check verificados.

## D7.1 — Cerrar y reutilizar geometría multi-aspecto

Esta subfase está **técnicamente implementada en D6B.7** y no debe duplicarse.
`compositionGeometry.ts`, `SceneSvg`, `PreviewCanvas` y
`PolihumanosComposition` ya verifican 9:16, 16:9 y 1:1 con 46/46 muestras.

Acción de Phase 7: mantener pruebas de regresión y no abrir un segundo motor
de canvas.

## D7.2 — Kokoro local y narración verificable

**Objetivo:** completar el camino real de preescucha/generación local.

**Dependencias:** D7.0, `.venv-ai`, `kokoro-onnx 0.6.1`, modelo/voces oficiales
fuera de Git y servicio loopback.

**Pruebas:** health, providers/models, WAV real por cada voz española,
FFprobe/WAV metadata, RMS/peak, no silencio, cache y cancelación. Repetir el
E2E que hoy falla sin falsificar la disponibilidad.

**Aceptación:** el WAV se genera localmente, es audible y verificable; la
duración alimenta escenas/subtítulos; si el servicio está offline, el flujo
queda bloqueado con un mensaje accionable.

## D7.3 — QA audiovisual profunda

**Objetivo:** complementar el muestreo actual con análisis local autorizado:
decodificación completa, silencios por intervalo, clipping, congelamientos,
frames negros y comparación de puntos temporales.

**Dependencias:** binarios Remotion ya disponibles o una herramienta local
autorizada; no instalar nada automáticamente.

**Pruebas:** fixtures sintéticos con black frame, audio clipping, silencio,
desfase constante y drift creciente; revisión humana de falsos positivos.

**Aceptación:** el informe separa con claridad evidencia automática de
percepción humana y no llama “PASS” a un stream meramente presente.

## D7.4 — Director IA editorial y contratos estructurados

**Objetivo:** consolidar el flujo prompt → creative brief → script → scene plan
→ asset requirements → Project editable.

**Reutilización:** parser determinista, `aiDirectorPlanner`, contratos,
materialización, `useStudioStore`, historial y `Project` 0.4.0.

**Brechas:** falta provenance unificada, diff de propuesta, severidad de
warnings y protección explícita contra reemplazo de contenido existente.

**Pruebas:** preservación de texto exacto, fuentes, idioma, recursos faltantes,
aceptar/rechazar, undo/redo atómico, IDs estables y reload.

## D7.5 — Adaptadores de imagen y video generativo

**Objetivo:** permitir proveedores opcionales para crear assets, siempre con
manifest, licencia, hash, origen y estado de revisión.

**Regla:** ninguna integración cloud obligatoria; ningún servicio de pago sin
configuración y aprobación del usuario. El video generado se importa como
asset editable, no aplana la escena ni sustituye la timeline.

**Pruebas:** provider offline, error, cancelación, reintento, asset duplicado,
hash, licencia faltante, media://, persistencia y eliminación segura.

## D7.6 — Alineación de voz y subtítulos

**Objetivo:** usar alineación palabra-a-palabra cuando exista; si no, usar
frases medidas desde el audio y declarar el modo `estimated`.

**Pruebas:** tildes/signos, última palabra, pausas, dos líneas, ancho seguro,
velocidad distinta, audio recortado, drift y mismatch entre guion y WAV.

**Aceptación:** narración y subtítulos tienen una fuente de texto común y el
último cue cubre el final real del audio sin truncar palabras.

## D7.7 — Orquestación, costos y consistencia creativa

**Objetivo:** cola de trabajos con cancelación, reintentos limitados,
checkpoints, presupuesto, rate limits, prioridad y estado reproducible.

**Pruebas:** reinicio, timeout, provider caído, doble job, costo máximo,
rollback, jobs parciales y recuperación sin perder el Project.

**Aceptación:** un job no ejecuta acciones fuera de sus capacidades ni inicia
descargas o costos no aprobados.

## D7.8 — Plantillas de producción reutilizables

**Objetivo:** plantillas editables para episodios, marca, transiciones,
subtítulos, formatos y dirección de Poli.

**Dependencias:** D7.4–D7.7 y revisión humana; no duplicar la composición
Remotion existente.

**Pruebas:** instanciación, overrides, compatibilidad legacy, provenance,
exportación en tres formatos y paridad preview/render.

## Orden recomendado y gates

```text
D6B8 approval
  -> D7.0 provider preflight
  -> D7.2 Kokoro real + D7.3 QA audiovisual
  -> D7.4 Director editable
  -> D7.6 alineación
  -> D7.5 assets opcionales
  -> D7.7 jobs/costos
  -> D7.8 plantillas
```

D7.1 no se vuelve a implementar. Cada subfase debe conservar el editor
manual, los proyectos antiguos y el render existente. No se inicia el paso
siguiente si falla typecheck, unitarias, E2E, render/FFprobe o la revisión de
seguridad correspondiente.

## Decisión actual

**NO-GO para comenzar Phase 7.** El roadmap es utilizable para planificación,
pero la aceptación humana, el E2E Kokoro y la estrategia de integración de los
worktrees siguen pendientes.

