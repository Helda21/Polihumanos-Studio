# Episodio 1 — sincronía audiovisual V3

Estado: corrección aplicada y validada técnicamente, sin commit.

Worktree: `D:\POLIHUMANOS_IA-worktrees\studio-ai-video-mvp`  
Rama: `feature/studio-ai-video-mvp`  
HEAD: `9368eccd69f0f08aae41ae5c7cfcc80110e5811a`

## Problema reproducido

El audio y los subtítulos estaban sincronizados, pero parte de la dirección visual todavía usaba índices de la versión antigua de 18 cues. Con los 10 cues actuales ocurría lo siguiente:

- «Por eso, el comienzo…» mostraba Antioquia/Cartagena/1812.
- «Fueron varias provincias…» mostraba «Próximo episodio · Cúcuta, 1821».
- La frase de 1815 encontraba «Antioquia» antes que «1815» y el marcador podía quedarse en 1812.
- «Eran documentos locales…» se rotulaba solamente como «Cúcuta · 1821».

No era un problema de decodificación ni de velocidad del audio. Era una asociación incorrecta entre el cue narrado y la composición visual.

## Corrección

En `src/lib/aiVideoPlan.ts`:

- El texto visual histórico se selecciona por contenido de la narración, no por índices heredados.
- Se añadieron reglas explícitas para `No`, «no fue un solo documento» y «varias provincias».
- «Eran documentos locales…» ahora muestra `Documentos locales · antes de Cúcuta, 1821`.
- La prioridad temporal reconoce 1815 antes de la mención de Antioquia.
- El marcador de la línea temporal usa origen y destino coherentes: 1991 → 1811 → 1812 → 1815 → 1821.
- Las pruebas comprueban que el orden de escenas, narración, subtítulos y dirección visual siga siendo uno a uno.

El audio no fue desplazado ni remezclado. El audio decodificado del MP4 V3 y el MP4 V2 tiene el mismo SHA-256 PCM: `A200FF0901410882FEC48E2D014D6C1767ABB5366A44349E90BFA753123B2ED3`.

## Mapa cue → imagen

| Tiempo | Audio/subtítulo | Dirección visual esperada |
|---:|---|---|
| 0.000–5.567 | Pregunta sobre 1991 | ¿1991 fue el comienzo? |
| 5.567–6.267 | No. | Respuesta: no |
| 6.267–10.500 | Retroceder hasta 1811 | Retrocedamos hasta 1811; marcador en 1811 |
| 10.500–17.233 | Cundinamarca y reforma de 1812 | Cundinamarca · Constitución provincial; marcador termina en 1812 |
| 17.233–22.833 | Antioquia y Cartagena en 1812 | Antioquia · Cartagena · 1812 |
| 22.833–28.733 | Provincias de 1815 | 1815 · Antioquia · Neiva · Mariquita; marcador en 1815 |
| 28.733–35.067 | Documentos locales antes de Cúcuta | Documentos locales · antes de Cúcuta, 1821 |
| 35.067–38.900 | No fue un solo documento | No fue un solo documento |
| 38.900–43.633 | Varias provincias organizan el poder | Varias provincias · organizar el poder |
| 43.633–50.287 | Próximo episodio, Cúcuta 1821 | Próximo episodio · Cúcuta, 1821 |

## Evidencia visual

Frames revisados en los cambios temporales relevantes:

- `output/ai-video-history-ep1-sync-v3/frames/01-1811.png`
- `output/ai-video-history-ep1-sync-v3/frames/02-cundinamarca-1812.png`
- `output/ai-video-history-ep1-sync-v3/frames/03-antioquia-cartagena-1812.png`
- `output/ai-video-history-ep1-sync-v3/frames/04-provinces-1815.png`
- `output/ai-video-history-ep1-sync-v3/frames/05-documents-cucuta-1821.png`
- `output/ai-video-history-ep1-sync-v3/frames/06-not-one-document.png`
- `output/ai-video-history-ep1-sync-v3/frames/07-organize-power.png`
- `output/ai-video-history-ep1-sync-v3/frames/08-final-cucuta.png`

La revisión confirma que el rótulo, el marcador temporal, el entorno y el subtítulo corresponden al contenido narrado. Poli permanece visible y reconocible.

La comprobación de reloj confirma `sceneStart == cueStart`, `sceneSubtitleEnd == cueEnd` y `scene.narration == cue.text` para los 10 cues; no hay desplazamiento entre audio, escena y subtítulo.

## MP4 verificable

`output/ai-video-history-ep1-sync-v3/history-ep1-sync-v3.mp4`

- Tamaño: 19,716,523 bytes.
- SHA-256: `7EBE3126ADE03B9B355A80020418067A898139A61E2AFD1F9B978B34E4FC4504`.
- Video: H.264, 1080 × 1920, 30 fps, 1517 frames, `50.566667 s`.
- Audio: AAC, estéreo, 48 kHz, `50.581000 s`, no silencioso.
- Decodificación completa: FFmpeg, código `0`, sin errores.

Archivos de evidencia:

- `output/ai-video-history-ep1-sync-v3/ffprobe-sync-v3.json`
- `output/ai-video-history-ep1-sync-v3/decode-sync-v3.json`
- `output/ai-video-history-ep1-sync-v3/audio-analysis-sync-v3.json`
- `output/ai-video-history-ep1-sync-v3/subtitle-alignment-sync-v3.json`
- `output/ai-video-history-ep1-sync-v3/history-ep1-sync-v3.polihumanos-project.json`

## Pruebas

- Vitest dirigido: 16/16 PASS.
- Vitest completo: 21 archivos, 77/77 PASS.
- Typecheck: PASS.
- Build: PASS; permanece únicamente el aviso conocido de chunk grande de Vite.
- E2E Chromium: 14/14 PASS.
- `npm.cmd run render:all`: PASS (`render:clean`, `render:full`, `export:demo`, `verify:media`).
- `git diff --check`: PASS.

La revisión audiovisual confirma la correspondencia visual en los puntos 1811, 1812, 1815, Cúcuta 1821 y cierre. La escucha humana sigue siendo necesaria para valorar naturalidad de voz y percepción fina de sincronía.
