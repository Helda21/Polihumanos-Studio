# Phase 6A — Reusable Components Inventory

This inventory separates useful behavior from prototype-specific composition
code. The destination paths below are recommendations for Phase 6B; none of the
recommended integrations has been implemented by this audit.

## Direct or near-direct reuse

### Audio ducking envelope

- **Source:** hardened archive `src/lib/audio-ducking.ts`.
- **Shape:** pure calculation from subtitle windows, attack/release and base
  volume.
- **Destination:** adapt into `src/lib/audioTimeline.ts` or a small shared
  audio utility used by both `PolihumanosComposition.tsx` and preview audio.
- **Why reusable:** deterministic and independent of React/Remotion lifecycle.
- **Required tests:** envelope at cue start/end, overlapping cues, no cue,
  frame/time conversion, clamping and preview/render equality.

### Roulette physics

- **Source:** hardened archive `src/lib/roulette-physics.ts`.
- **Shape:** deterministic slot/deceleration calculations.
- **Destination:** a tested visual-element helper under `src/lib/` only if the
  product retains the roulette motif.
- **Required tests:** same frame produces same state, final slot selection,
  duration boundaries and reduced-motion/intensity options.

### Episode validation ideas

- **Source:** hardened archive `scripts/lib/episode-validator.mjs`,
  `audio-qa.mjs`, `wav-parser.mjs` and `validate-episode.mjs`.
- **Destination:** extend existing `scripts/verify-media.mjs` and
  `scripts/verify-audio.mjs` with isolated checks.
- **Important caveat:** the prototype validator is not a drop-in validator;
  its image stream expectation and optional ffprobe behavior must be reviewed
  against Studio assets. Its reports are not proof of visual semantic parity.

## Adaptable visual primitives

### Ken Burns

- **Source:** `DocumentarySequence.tsx` and episode `VisualScene.kenBurns`.
- **Current Studio:** `src/lib/keyframes.ts`, `src/components/SceneSvg.tsx`,
  `src/video/PolihumanosComposition.tsx` already evaluate deterministic
  transform keyframes.
- **Recommendation:** expose a preset that writes position/scale keyframes to
  an image element. Do not create a separate Ken Burns renderer.
- **Acceptance:** a preset is editable after creation; preview and render match
  at first, middle and last frames.

### Cinematic overlays and disclosure

- **Source:** grade/vignette/motes/disclosure in `DocumentarySequence.tsx`.
- **Current Studio:** scene elements, styles and existing SVG composition.
- **Recommendation:** create ordinary overlay elements or effect parameters in
  the Project schema only after a migration design. Keep the disclosure text
  separate from subtitles and preserve its provenance.
- **Risk:** fixed overlays can cover subtitles or create unexpected black/alpha
  layers. Add safe-area and z-order tests.

### Brand templates

- **Source:** prototype `BrandConfig`, theme and title/closing components.
- **Current Studio:** `src/data/library.ts`, styles and project defaults.
- **Recommendation:** map brand configuration to editable Project values and
  assets. A template must generate project data, not hide a fixed composition.

### Documentary scene timing

- **Source:** prototype `episode.ts` and `DocumentarySequence.tsx`.
- **Current Studio:** scenes, media element ranges, subtitle timing and
  `mediaTimeline.ts`.
- **Recommendation:** adapter converts seconds to project frames, validates
  contiguity and preserves explicit pauses. It must not distribute text by
  character count when measured audio timing exists.

## New architecture required before reuse

### Word-level subtitle alignment

Prototype `WordTimestamp` and `DynamicSubtitles` are valuable behavior, but the
current `SubtitleCue` has no word timestamp list. Add an optional, migrated
field such as `words: { text, start, end }[]` only after updating
`src/types/project.ts`, `src/lib/projectSchema.ts` and `docs/PROJECT_SCHEMA.md`.
Phrase-only cues remain the fallback and must preserve every word.

### Geospatial maps and animated diagrams

The specification references `ColombiaMap.tsx` and `src/data/colombiaMap.ts`,
but the exact Colombia ZIP is absent. No Studio map primitive is currently
verified. The future design needs a data contract for coordinates, labels,
paths, disclosure and licensing. Do not import unverified map assets or present
generated illustrations as documentary photographs.

### AI Director proposal and transaction

The existing `aiVideoPlan.ts` generates projects, but the target architecture
needs a typed proposal envelope, validation stages, provenance, asset
capabilities and reversible application. See
`AI_DIRECTOR_INTEGRATION_ARCHITECTURE.md`.

## Already implemented — do not duplicate

| Capability | Existing path |
| --- | --- |
| Project schema/migration | `src/types/project.ts`, `src/lib/projectSchema.ts` |
| Media persistence | `src/lib/projectPersistence.ts`, `src/lib/mediaStorage.ts` |
| Media timeline bounds | `src/lib/mediaTimeline.ts` |
| Independent media dissolve | `src/lib/mediaTransitions.ts` |
| Preview/render scene primitive | `src/components/SceneSvg.tsx`, `src/video/PolihumanosComposition.tsx` |
| Audio track mounting | `src/types/project.ts`, `src/video/PolihumanosComposition.tsx` |
| Phrase subtitle timing/layout | `src/lib/subtitleTiming.ts` |
| Scalar keyframes | `src/lib/keyframes.ts` |
| AI-generated editable project | `src/lib/aiVideoPlan.ts`, `src/components/AIVideoStudio.tsx` |
| Local AI boundary | Local AI Engine adapters and existing Voice Studio paths |

## Do not reuse as production architecture

- Fixed `Sequence` composition with episode-specific hard-coded scene order.
- `staticFile` paths as a replacement for `media://` asset persistence.
- Prototype absolute Windows paths in audio composition scripts.
- Unverified render reports as a substitute for Studio QA.
- A flattened MP4 as the only representation of an AI-generated project.
- Remote TTS or cloud asset generation as an implicit requirement.

## Proposed implementation order

1. Build and test the episode-to-Project adapter using existing media and
   subtitle contracts.
2. Add optional word timestamps and validation without breaking old projects.
3. Add reusable deterministic visual presets through ordinary elements and
   keyframes.
4. Add the AI proposal/transaction/provenance layer around the existing plan
   builder.
5. Extend semantic audiovisual QA after the baseline render path is stable.

Each step must be independently reversible and must leave manual editing
usable without the AI Director.
