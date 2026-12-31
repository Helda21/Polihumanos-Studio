# Phase 6A — Prototype Compatibility Matrix

## Evidence and artifact status

Reference directory: `C:\Users\david\.gemini\antigravity\scratch`

| Requested artifact | Status | Verified detail |
| --- | --- | --- |
| `polihumanos-video-source.zip` | **Missing** | The exact filename was not present. The specification describes it, but its contents were not audited. |
| `palabras-que-despiertan-hardened.zip` | **Present** | 10,657,526 bytes; SHA-256 `6C0E6913ADDA0C59C9A6820F1DE249DD7EDF14FA58722EC51D34F0C66DADA830`. Read as a ZIP listing and selected text/source entries only. |
| `Polihumanos_Studio_AI_Director_Especificacion_Tecnica.md` | **Present** | 25,927 bytes; SHA-256 `19E70D654F3E0182102C2073383AD2EB12376432A4D5E6FD1ADD3D4E68E8C2E8`. Read in full. |
| `Polihumanos_Studio_Anexo_02_Palabras_Que_Despiertan.md` | **Missing** | The exact Markdown filename was not present. |
| `palabras-que-despiertan-source.zip` | **Additional, not an exact replacement** | 10,588,550 bytes; SHA-256 `B61D75411061298F4AFC59C3427747D4BD800A636976DE0CF393E9394BFC7253`. Used only as an available prototype reference. |
| `Polihumanos_Studio_Anexo_02_Palabras_Que_Despiertan.docx` | **Additional equivalent-format candidate** | 47,009 bytes; SHA-256 `84E893C212D3D16DBB8590CBF3BBB6E8B8454FB7D286AB0F26648F69B633EF30`. Text was read from `word/document.xml`; it was not executed. |

The missing Colombia ZIP and missing Annex Markdown remain blockers for a
complete audit of the exact supplied set. The available hardened ZIP, source
ZIP, specification and DOCX are sufficient for this compatibility assessment,
but not evidence that the absent Colombia prototype was inspected.

## Classification legend

- **Reusable directly**: pure logic or data contract can be adopted with tests
  and without creating a competing runtime.
- **Requires adaptation**: useful behavior exists, but it must target the
  current `Project`/`Scene`/Remotion contracts.
- **Already implemented in Studio**: the capability exists in the current
  worktree and should be reused rather than copied.
- **Requires new architecture**: the concept needs a new shared contract before
  implementation.
- **Not recommended**: importing it would create technical debt, a second
  source of truth, or a misleading production capability.

## Matrix

| Prototype component | Prototype evidence | Current Studio counterpart | Classification | Recommended treatment |
| --- | --- | --- | --- | --- |
| Animated Colombia maps | Specification paths `ColombiaMap.tsx`, `src/data/colombiaMap.ts`; exact Colombia ZIP missing | No geospatial scene primitive verified | Requires new architecture | Define a data-driven map/diagram element after the project schema adapter. Do not copy absent/unverified assets. |
| Ken Burns | `DocumentarySequence.tsx` and `VisualScene.kenBurns` | `src/lib/keyframes.ts`, `SceneSvg.tsx`, `PolihumanosComposition.tsx` | Requires adaptation; partly already implemented | Convert the effect to ordinary position/scale keyframes or a tested helper. Keep frame-deterministic evaluation in the existing engine. |
| Cinematic overlays | Prototype grade, vignette, motes and disclosure layers in `DocumentarySequence.tsx` | Scene SVG styling and project elements; no generic overlay registry | Requires adaptation | Represent overlays as editable elements/styles with safe defaults. Do not hard-code them into a second composition. |
| Word roulette | `WordRoulette.tsx`, `roulette-physics.ts` | No equivalent verified | Reusable directly for pure timing/physics; adaptation for rendering | Port only pure deterministic helpers after license/source review; render through Studio elements and current frame. |
| Word-synchronized subtitles | Prototype `DynamicSubtitles.tsx`, `WordTimestamp`, `SubtitleCue.words` | `SubtitleCue`, `subtitleTiming.ts`, two-line layout | Requires new schema fields and adaptation | Add optional word timings with migration and fallback to phrase cues. Never drop original text when alignment is unavailable. |
| Audio ducking | Prototype `audio-ducking.ts`, `AudioTrackManager.tsx` | `AudioTrack`, `AudioMix`, Remotion audio mounting; limited editor exposure | Reusable directly as pure function; adaptation for mix model | Use one deterministic envelope in preview/render and persist parameters on tracks or mix. |
| Narration-based scene alignment | Prototype episode validator/timing and narration start | `buildAlignedSubtitleCues`/`subtitleTiming.ts`; no general narration alignment contract | Requires adaptation | Measure actual audio duration and preserve explicit cue/scene boundaries. Add deterministic alignment tests. |
| Brand templates | Prototype `BrandConfig`, theme and title/closing components | `src/data/library.ts`, Studio styles, existing project configuration | Requires adaptation; partly already implemented | Map brand values to existing project/style fields. Keep templates as editable project initialization, not opaque compositions. |
| Episode configuration schema | Prototype `episode.ts` with Zod episode config | `src/types/project.ts`, `src/lib/projectSchema.ts` version `0.4.0` | Requires adaptation | Add a one-way import adapter from episode config to Project. Do not maintain two runtime schemas for saved projects. |
| Render validation | Prototype `scripts/lib/episode-validator.mjs`, `audio-qa.mjs`, `wav-parser.mjs` | `scripts/verify-media.mjs`, `scripts/verify-audio.mjs`, Remotion render pipeline | Requires adaptation; current QA already exists | Reuse validation ideas and pure checks; retain Studio resolvers and add semantic checks incrementally. Do not copy the prototype's unverified stream assumptions. |
| Audio track manager | Prototype Remotion-only `AudioTrackManager.tsx` | `AudioTrack` data and `PolihumanosComposition.tsx` | Already implemented in a more general form; adapt missing features | Extend current track/mix UI only where tests identify a gap. Avoid a second audio graph. |
| Documentary sequence | Prototype fixed `DocumentarySequence.tsx` | `SceneSvg.tsx` + `PolihumanosComposition.tsx` | Not recommended as a second composition | Convert its effects to editable scene elements/presets. Do not mount the fixed sequence beside the Studio renderer. |
| Emotional closing | Prototype closing component | Existing scene/keyframe/transition support | Requires adaptation | Implement as a template that creates editable elements, if a product requirement remains. |
| Local asset validation | Hardened episode validator | `mediaStorage.ts`, `render-project.mjs`, project schema | Already implemented in related form | Extend current `media://` resolver and render materialization; preserve original asset bytes. |
| Fixed staticFile paths | Prototype `public/images`/`public/audio` references | IndexedDB `media://` and render materialization | Not recommended | Never make prototype absolute/public paths the Studio persistence contract. |
| Remote or Edge TTS | Mentioned in prototype architecture | Local AI Engine / Kokoro capability declarations | Not recommended as a mandatory dependency | Keep local/offline path first; expose providers through explicit adapters only with user authorization. |

## Dependency compatibility

The Studio uses Remotion `4.0.544`, React `19.3.1`, Zod `4.6.7` and Vite
`8.3.8`. The prototype integration plan references Remotion `4.0.276`, React
18 and Zod 3. No prototype dependency should be copied without a separate
compatibility test. The Studio currently has no Three.js, React Three Fiber or
`@remotion/three`; a 3D travel module is outside this phase and requires an
independent dependency/performance/licence decision.

## Decision

Proceed with a project adapter and shared primitives in Phase 6B. Do not merge
prototype source trees, do not flatten prototype output into a video-only
asset, and do not claim exact parity with the absent Colombia ZIP.
