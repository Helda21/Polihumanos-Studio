# Phase 6A — Polihumanos Studio Architecture Audit

Date: 2026-12-29  
Worktree: `D:\POLIHUMANOS_IA-worktrees\studio-ai-video-mvp`  
Branch: `feature/studio-ai-video-mvp`  
HEAD: `9368eccd69f0f08aae41ae5c7cfcc80110e5811a`

## Scope and evidence labels

This is a read-only architecture and compatibility audit. No prototype code,
package manifest, lockfile, source media, or renderer was integrated.

- **Verified** means inspected in the current worktree, in a supplied archive,
  or produced by a command recorded in the Phase 6A baseline report.
- **Previously reported** means stated by the Phase 5 acceptance report or by
  the supplied specification, but not independently repeated in this audit.
- **Assumption / proposal** means a recommendation for Phase 6B, not an existing
  capability.

## Executive finding

The Studio already has a shared project, asset, preview, persistence and
Remotion render path. The current implementation is therefore a viable host for
both manual editing and an AI Director, but it is not yet a general NLE and it
does not yet expose the prototype concepts as a versioned AI-plan transaction.

The safest direction is adapter-based integration into the existing
`Project`/`Scene`/`TimelineElement` model. The prototypes must not become a
second editor, a second renderer, or a second persistence layer. In particular,
the fixed prototype compositions and their hard-coded episode timelines should
be converted into editable project data before they enter the Studio.

## Current Studio architecture — verified

### Application and state

| Area | Current implementation | Assessment |
| --- | --- | --- |
| Application shell | `src/components/StudioApp.tsx` | Implemented; Recording Studio, Hybrid Editor and AI-oriented views share the application. |
| Store | `src/store/useStudioStore.ts` | Implemented Zustand source of truth with project, scene, assets, selection, history and persistence actions. |
| Project types | `src/types/project.ts` | Implemented version `0.4.0` model. It has scenes, elements, assets, audio tracks, subtitles, export and recording data. |
| Schema/migrations | `src/lib/projectSchema.ts`, `docs/PROJECT_SCHEMA.md` | Implemented Zod validation and migration to `0.4.0`. |
| Timeline model | `Scene.elements[]` plus element `start`/`end` | Implemented for current media workflow; there is no general `TimelineTrack[]` abstraction. |
| Persistence | `src/lib/projectPersistence.ts`, `src/lib/mediaStorage.ts` | Implemented local JSON manifests plus IndexedDB media blobs. Blob data is not put in localStorage. |
| History | `src/store/useStudioStore.ts` | Implemented in-memory undo/redo snapshots for store operations. It is not yet a durable project history log. |

### Manual editing path

The current editor has verified implementations for importing/placing media,
selection, timeline movement, trim, split, media transitions, audio-track
parameters, phrase subtitles, keyframe interpolation and scene persistence.
The relevant modules are:

- `src/components/EditorView.tsx`
- `src/components/EditorMediaLibrary.tsx`
- `src/components/AssetLibrary.tsx`
- `src/components/Timeline.tsx`
- `src/components/Inspector.tsx`
- `src/components/PreviewCanvas.tsx`
- `src/components/SceneSvg.tsx`
- `src/lib/mediaTimeline.ts`
- `src/lib/mediaTransitions.ts`
- `src/lib/audioTimeline.ts`
- `src/lib/subtitleTiming.ts`
- `src/lib/keyframes.ts`

This is **partial** relative to a professional NLE. Visual and audio tracks
are represented by typed project data, but the project does not yet have a
first-class track collection, clip grouping/compound clips, a curve editor,
word-level subtitle alignment, or a durable command history.

### Preview and render

`src/components/SceneSvg.tsx` is used by the browser preview and by
`src/video/PolihumanosComposition.tsx`. `src/components/PreviewCanvas.tsx`
resolves `media://` assets through `src/lib/mediaStorage.ts`. The Remotion
composition resolves the same project model and `scripts/render-project.mjs`
materializes media into a render directory before invoking `src/video/Root.tsx`.

This is the strongest existing integration seam: transform evaluation,
media-source time mapping, media transitions and the `mediaReplacesBackdrop`
rule are shared or intentionally mirrored. It is not a universal scene graph;
for example, `TimelineElement.crop` exists in the model but the inspected
`MediaLayerSvg` path does not yet apply a functional crop transform.

### Audio and subtitles

- `AudioTrack` in `src/types/project.ts` stores asset reference, timing,
  speed, volume, mute/solo, fades and optional waveform metadata.
- `src/lib/audioTimeline.ts` currently provides deterministic fade/timing
  helpers; Remotion mounts audio in `PolihumanosComposition.tsx`.
- `src/lib/subtitleTiming.ts` creates phrase-level cues, weighted timing and
  measured two-line layout. `SubtitleCue` currently has text and frame bounds,
  but no word timestamp array.
- The current Studio is therefore suitable for phrase cues, not yet for
  reliable word-by-word highlighting from narration alignment.

### AI Director path

`src/components/AIVideoStudio.tsx` and `src/lib/aiVideoPlan.ts` provide a
deterministic, Spanish-oriented prompt/script flow that creates an editable
project. `src/components/DirectorView.tsx` provides a related deterministic
script import and local TTS queue. Both use the shared store and can call the
local AI engine; they do not create a second editor.

The current implementation is an **AI-assisted project builder**, not the full
proposal/validation/transaction architecture described by the supplied
specification. There is no general typed plan envelope, provenance record for
each generated decision, reversible command batch, provider capability
registry, or render-job contract for AI output.

## Prototype audit

The supplied hardened archive was inspected as a ZIP listing and selected
source files were read without executing archive code. The following concepts
are present in the prototype but are not production integrations:

- `DynamicSubtitles`: frame-based cue selection and current-word emphasis.
- `AudioTrackManager`: narration placement, music ducking and roulette SFX.
- `DocumentarySequence`: deterministic Ken Burns, crossfade, grade, vignette,
  particles and disclosure label.
- `WordRoulette` and `src/lib/roulette-physics.ts`: deterministic roulette
  timing/physics helpers.
- `src/lib/audio-ducking.ts`: pure ducking envelope.
- `episode.ts`: episode validation, word timestamps, subtitle cues and visual
  scene configuration.
- `scripts/lib/episode-validator.mjs`: draft/render-ready validation patterns.

The prototype is a fixed Remotion episode composition. It does not provide a
general editor, project persistence, asset vault or shared Studio schema. The
exact reusable/adapt/not-recommended classification is in
`PROTOTYPE_COMPATIBILITY_MATRIX.md` and
`REUSABLE_COMPONENTS_INVENTORY.md`.

## Modes and shared contracts

| Contract | Manual mode | AI Director mode | Current shared status |
| --- | --- | --- | --- |
| Project schema | Direct editing of `Project` | `aiVideoPlan` creates a `Project` | Shared today; schema needs provenance/plan additions later. |
| Timeline | `Scene.elements[]`, audio and subtitle arrays | Generated elements/cues | Shared data, but not a generic multi-track abstraction. |
| Assets | IndexedDB and `media://` | Local/imported assets and generated references | Shared resolver; generated-resource lifecycle is incomplete. |
| Preview | `PreviewCanvas`/`SceneSvg` | Same preview after project creation | Shared today. |
| Render | Remotion `PolihumanosComposition` | Same Remotion path through export server | Shared today. |
| Persistence | Project manifest + IndexedDB | Same store/persistence | Shared today; no AI-plan provenance persistence. |
| Undo/redo | Store snapshots | Store snapshots around current actions | Shared today; no transactional AI command history. |

## Dependency and execution audit

Verified current package versions include React `19.3.1`, Remotion and
`@remotion/*` `4.0.544`, Vite `8.3.8`, Vitest `5.1.0`, Playwright `1.65.1`,
Zustand `5.1.0` and Zod `4.6.7`. The prototype integration plan references
Remotion `4.0.276`, React 18 and Zod 3. The version mismatch is a compatibility
risk; dependencies must not be copied from the prototype.

No Three.js, React Three Fiber, or `@remotion/three` dependency is present in
the Studio. A future 3D travel module must therefore be isolated and reviewed
as a new dependency decision. It is not part of this audit implementation.

Remotion's local compositor binaries are available under
`node_modules/@remotion/compositor-win32-x64-msvc/ffmpeg.exe` and
`ffprobe.exe`; they are not available as global commands in the current shell.
The existing render scripts should remain the only resolver for these tools.

The normal workflow is local-first: browser preview, IndexedDB, local
Remotion/FFmpeg and the loopback Local AI Engine. No mandatory cloud provider
was found in the inspected Studio path. CPU rendering is the safe baseline;
GPU acceleration is an environment optimization, not a product dependency.

## Gaps against the target product

1. No first-class generic tracks/clips contract shared by timeline, preview and
   render; the current `Scene.elements[]` contract must be evolved carefully.
2. No durable AI Director proposal/transaction/provenance model.
3. No word-level subtitle alignment in the Studio schema.
4. No general animation graph, reusable SVG animation registry or editable
   easing/curve interface.
5. No map/diagram scene primitives or geospatial interpolation in the Studio.
6. Crop data is present but not fully applied by the inspected media preview
   path.
7. Audio ducking is available in the prototype and some render behavior exists
   in Studio, but a single editor-visible mix graph is not yet exposed.
8. Visual render QA is primarily structural/metadata based; existing tests do
   not prove semantic content of every rendered frame.
9. Project portability is local and functional, but generated-resource
   provenance and portable AI plans need explicit contracts.

## Recommended boundary

Phase 6B should begin with a schema-preserving adapter and validation layer,
not a new editor. Prototype episode data should be converted into ordinary
Studio scenes, media elements, audio tracks, subtitle cues and keyframes. The
exported MP4 remains a derivative; the editable project and its asset manifest
remain the source of truth.

## Audit acceptance criteria

This audit is complete when:

- the current branch, HEAD, dirty paths and external checkpoint are recorded;
- supplied artifact availability and exact mismatches are explicit;
- current Studio capabilities are tied to real source paths;
- prototype concepts are classified without importing unreviewed code;
- Phase 6B has an incremental implementation and test plan;
- no source code, dependencies, checkpoints or prior render evidence were
  modified.

All criteria are met by the companion Phase 6A documents. Phase 6B itself has
not started.
