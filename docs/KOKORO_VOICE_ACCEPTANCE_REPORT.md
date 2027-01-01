# Kokoro Voice Acceptance — D6B.9

## Alcance

Esta aceptación cubre disponibilidad local, selección de voz, generación real,
preescucha, reproducción y métricas objetivas de dos muestras. No declara una
evaluación humana de naturalidad, pronunciación, acento o intención dramática.

## Muestras

Ruta raíz:

`D:\POLIHUMANOS_IA-worktrees\studio-ai-video-mvp\output\phase6b9-kokoro-acceptance-20261230`

| Archivo | Guion | Voz | Job | Tamaño | Duración | SHA-256 |
| --- | --- | --- | --- | ---: | ---: | --- |
| `spanish-ef-dora.wav` | Narración educativa en español | `ef_dora` | `d009c4e0368d4236949bbf972c465c80` | 357,804 B | 7.453333 s | `DABA811FD4007C5C5C7311BF967287241A7BFB2DC03DFE10D40417568EFB17EA` |
| `english-em-alex.wav` | Narración cinematográfica en inglés | `em_alex` | `49fe585ccdfa4c99b127d22d0811c606` | 340,556 B | 7.094 s | `FA95F3379C10300D11B2DF50F938B436A3EEF07B535B1113B6BF0EC8B2AD468D` |

## Análisis objetivo

| Archivo | Formato | RMS | Pico | No silencioso | Clipping ≥ 0.999 |
| --- | --- | ---: | ---: | --- | ---: |
| Español | WAV PCM-16, 24 kHz, mono | -25.7066 dB | -6.2920 dB | Sí; 86.95 % de muestras sobre -60 dB | 0 |
| Inglés | WAV PCM-16, 24 kHz, mono | -24.8002 dB | -7.8033 dB | Sí; 88.53 % de muestras sobre -60 dB | 0 |

FFprobe confirmó un stream PCM `pcm_s16le`, 24 kHz, mono en cada archivo.
`audio-analysis.json` contiene las métricas completas y el método usado.

## Preescucha

El recorrido Chromium específico terminó **3/3 PASS**. Para la preescucha:

- las tres opciones españolas fueron descubiertas;
- se seleccionó la voz `em_santa`;
- el botón dejó de estar deshabilitado solo después del health check;
- el endpoint generó un WAV real;
- el frontend creó un `blob:` URL;
- la reproducción HTML5 avanzó con `paused=false`, `readyState=4` y tiempo
  actual medible.

## Limitación de idioma inglés

La API actual de `local-ai-service.py` no recibe un campo de idioma y su ruta
Kokoro invoca `engine.create(..., lang="es")`. Por eso la muestra inglesa
prueba que `em_alex` genera señal con un guion inglés, pero **no demuestra** una
configuración fonética inglesa nativa ni calidad perceptual en inglés. Resolver
esa diferencia requeriría una modificación de contrato/código no autorizada
en D6.9.

## Integración en proyecto editable

AI Video Studio generó un proyecto nativo con:

- 3 escenas;
- 3 cues de subtítulos por frase;
- 1 `AudioAsset` WAV de Kokoro;
- alineación `Frases medidas con Kokoro`;
- transiciones automáticas;
- proyecto aún editable en el Hybrid Editor.

La exportación MP4 desde el botón quedó **BLOCKED** por el error del lanzador
HTTP que no carga `tsx/esm` antes de importar `projectRenderReadiness.ts`.
No se generó un MP4 nuevo a partir de estas muestras y no se declara paridad
visual o audiovisual para este recorrido.

## Criterio de aceptación

| Criterio | Resultado |
| --- | --- |
| Runtime local | PASS |
| Modelo y voces verificadas | PASS |
| Selección de voz | PASS |
| Voz española real | PASS técnico |
| Voz inglesa real | PASS técnico, idioma nativo pendiente |
| Preescucha | PASS |
| Reproducción | PASS técnico |
| WAV no silencioso | PASS |
| Clipping significativo | No observado por métrica objetiva |
| Naturalidad humana | PENDING |
| Exportación AI Video Studio | BLOCKED por loader ESM |
| Aprobación de publicación | PENDING |

