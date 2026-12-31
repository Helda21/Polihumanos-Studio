# AI Director — Current State Audit

## Scope

This document describes the implementation found in the current dirty
worktree. It does not describe the future architecture as if it were already
implemented.

## Existing entry points

### Director IA — `src/components/DirectorView.tsx`

Director IA is a deterministic, local authoring flow:

```text
structured script text
  -> parseStructuredScript()
  -> Scene[] plan + character/dialogue elements
  -> human reviews plan
  -> updateProject() or validated JSON import
  -> Hybrid Editor
```

The parser accepts scene headers, locations and speaker lines. `sceneFromStructured`
creates scene metadata, character elements and dialogue text elements. The
“Abrir en editor” action applies the plan to the current project and changes to
the editor view. It does not publish, render or request physical-device
permissions.

The JSON input path uses `parseProject(JSON.parse(content))`, so imported
projects pass the existing schema/migration validation. It is a project import,
not a proposal with a dry-run diff or a source/provenance record.

### Generation queue

When the Local AI Engine is online, `generateProduction()`:

1. flattens parsed scene lines into queue items;
2. resolves a local voice profile by speaker/character;
3. calls `generateLocalVoice()` and polls `waitForLocalAIJob()`;
4. fetches the resulting WAV and runs `inspectAudioBlob()`;
5. rejects silent audio;
6. creates an `AudioAsset` with provider, voice, job, text, waveform and
   inspection metadata;
7. creates an `AudioTrack` at the generated duration;
8. creates phrase subtitle cues from measured line durations;
9. updates scenes, project duration, global subtitles, audio assets/tracks and
   production status.

The queue is sequential, supports one retry and exposes cancellation. The
project update occurs after the batch has produced results, so a failed batch
does not intentionally apply a partially generated project. There is no
durable generation job record or provenance object beyond the audio asset
metadata and visible queue state.

### AI Video Studio — `src/components/AIVideoStudio.tsx`

AI Video Studio has two input modes:

- **Prompt local:** `parseAIVideoPrompt()` extracts topic, duration, format,
  character, setting and exact narration sections.
- **Manual:** the user edits title, script, format, character, setting, voice,
  speed and direction options directly.

Both modes construct a preview using `buildAIVideoProject()`. The builder is
deterministic and maps cues to scenes. It creates character/object/text
elements, camera config, transitions, scalar keyframes and phrase subtitle
cues. Historical scripts receive a specific deterministic direction profile
with timeline-year labels and source labels.

When a local Kokoro profile is available and the Local AI Engine is online,
the component can:

- generate and inspect a full WAV;
- measure phrase durations with the same voice;
- build a project whose duration follows the measured audio;
- add an `AudioAsset` and `AudioTrack`;
- import the result into the shared store;
- open the Hybrid Editor;
- export through `http://127.0.0.1:8787/render` using Remotion.

When the service is offline, prelisten and generation are disabled and the UI
states that no TTS is simulated. This is the correct safety behavior, although
the current E2E prelisten test needs the service precondition to be provided by
the test environment.

## Shared project and rendering model

### Project schema

`src/types/project.ts` and `src/lib/projectSchema.ts` define schema `0.4.0`.
The current model contains:

- `Project.scenes[]` with scene-local elements and subtitles;
- `Project.mediaAssets[]`, `assets[]` and `audioAssets[]`;
- `Project.audioTracks[]` and `audioMix`;
- `Project.voiceProfiles[]`;
- canvas resolution, FPS, duration and export configuration;
- production metadata, script source and recording data.

It has no first-class AI proposal, plan version, resource requirement,
provider capability, warning severity or provenance record. It also has no
generic `TimelineTrack[]`; visual elements are in `Scene.elements[]`, audio is
in `AudioTrack[]` and subtitles are in scene/global cue arrays.

### Store and history

`src/store/useStudioStore.ts` is the shared Zustand store. `updateProject()`
and `importProject()` use `applyProjects()`, which creates an in-memory history
entry unless a history transaction is already open. Existing operations expose
`beginHistoryAction`, `endHistoryAction`, `undo` and `redo`.

The current AI flows can therefore reuse the store, but they do not yet have a
proposal transaction that validates all operations before creating one
undoable entry or that produces a reviewable before/after diff.

### Assets and persistence

`src/lib/mediaStorage.ts` stores media bytes in IndexedDB and keeps stable
`media://` references. `src/lib/projectPersistence.ts` serializes project
manifests to localStorage and has an asynchronous persistence queue. Transfer
exports materialize assets into a file manifest. These are reusable services.

Generated voice assets currently use inline data URLs in the project before
normal persistence preparation. That is acceptable for the existing small WAV
flow, but a future AI asset orchestrator must route large generated media
through the same IndexedDB/transfer contract and must not put large video data
in localStorage.

### Preview and Remotion

`PreviewCanvas` and `SceneSvg` render project scenes in the browser. The
Remotion `PolihumanosComposition` uses the same project, scene and audio-track
structures. `scripts/render-project.mjs` materializes `media://` resources in
`public/render-media` and invokes the existing Remotion composition. The local
AI export server calls this script; it does not create a second renderer.

## Reuse and duplication decisions

| Existing capability | Reuse decision |
| --- | --- |
| Deterministic prompt parser | Keep as an independent provider mode; wrap its output in a future proposal contract. |
| Structured script parser | Keep; make its output adapter-compatible rather than replacing it. |
| Scene planning helpers | Keep `aiVideoPlan.ts`; extract only when tests show a stable shared boundary. |
| Voice profile/Local AI calls | Reuse `localAi.ts`; expose explicit capability/status in the future contract. |
| Batch queue/retry/cancel | Reuse `runSequentialBatch`; persist job/provenance only if required by the next acceptance test. |
| Asset storage | Reuse `mediaStorage.ts` and `projectPersistence.ts`. |
| Timeline/editor | Reuse `EditorView`, `Timeline`, `SceneSvg` and store actions. |
| Preview/render | Reuse `SceneSvg` and `PolihumanosComposition`; do not add an AI composition. |
| Human review UI | Reuse existing plan review buttons and add a proposal diff/status, not a second review application. |

## Current limitations

1. Applying Director IA directly patches the current project; it does not first
   create a typed proposal with a dry-run validation report.
2. AIVideoStudio's generated-project builder resets media asset arrays in the
   generated result, so additive use on a media-rich project requires a
   preservation policy before reuse.
3. Voice alignment is phrase-duration based, not word-level.
4. Provider types include remote names, but the audited path only guarantees
   local loopback behavior; no provider registry or external adapter contract
   exists.
5. The timeline is editable but not a generic track/clip domain model.
6. AI generation provenance is split between audio metadata, script source and
   production fields rather than a single record.
7. The Kokoro preview E2E requires the Local AI Engine to be online; the current
   failure is a missing-service precondition.

## Phase 6B.1 implication

The first implementation should be a pure domain contract and adapter around
these existing paths. It should not change the visual editor, add an AI
provider, alter the Project schema unnecessarily or start a real TTS job. The
deterministic parser must continue to work if Local AI is offline.
