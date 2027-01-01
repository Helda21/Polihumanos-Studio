# Phase 6B — AI Director Implementation Roadmap

This roadmap adapts Phase 6A to the current code. It does not authorize or
implement any of the listed changes.

## Principles for every subphase

- Keep `Project` plus its existing scene/audio/subtitle structures as the
  source of truth.
- Reuse `useStudioStore`, `SceneSvg`, `PolihumanosComposition`, media storage
  and the current Remotion pipeline.
- Do not add `TimelineTrack[]` or a second editor in this roadmap.
- No dependency installation is required for 6B.1–6B.6 as scoped here.
- All generated media remains outside Git and preserves original bytes.
- Every AI action is reviewable, deterministic where possible and reversible.

## Roadmap matrix

| Subphase | Objective | Candidate affected files | Reuse/dependencies | Main risks | Required tests | Acceptance | Rollback |
| --- | --- | --- | --- | --- | --- | --- | --- |
| **6B.1 Contracts and domain models** | Define proposal, brief, asset requirement, warning, provider capability and validation result without changing saved Project semantics. | New `src/lib/aiDirectorContracts.ts`, `src/lib/aiDirectorContracts.test.ts`, optionally `src/lib/aiDirectorValidation.ts` and its test; docs only. | Reuse `aiVideoPlan.ts`, `scriptAudio.ts`, `parseProject`, existing project types. No new package. | Contract drift, duplicated schema, accidentally persisting secrets/media. | Unit tests for parsing, deterministic serialization, required/optional resources, warning severity, provider status and invalid ranges. | A prompt/structured plan can be represented and validated without mutating a project; old `0.4.0` projects are untouched. | Remove only new contract/validation files; no Project migration or store change in this step. |
| **6B.2 Prompt-to-script and scene planning** | Adapt deterministic prompt and structured-script outputs into one proposal planner while retaining both independent modes. | `src/lib/aiVideoPlan.ts`, `src/components/DirectorView.tsx`, `src/components/AIVideoStudio.tsx`; new planner tests and possibly `src/lib/aiDirectorPlanner.ts`. | Reuse `parseAIVideoPrompt`, historical direction helpers, `parseStructuredScript`, `sceneFromStructured`. No provider required. | Losing exact source text, changing existing generated scenes, encoding/locale errors. | Existing AI plan tests plus new equivalence tests for prompt/script, format, duration, historical profile and text preservation. | Both UIs produce the same proposal shape; current UI behavior and deterministic parser remain available. | Keep the adapter behind the existing UI; revert only the adapter call path if compatibility tests fail. |
| **6B.3 Asset and narration orchestration** | Turn asset and voice needs into explicit states and connect available local narration without fake success. | New `src/lib/aiDirectorAssets.ts` and tests; targeted changes to `src/lib/localAi.ts`, `src/components/LocalAIManager.tsx`, `AIVideoStudio.tsx` only if required. | Reuse `mediaStorage.ts`, `projectPersistence.ts`, `AudioAsset`, `AudioTrack`, `runSequentialBatch`, `inspectAudioBlob`, Kokoro status. | Large data URLs, partial jobs, unavailable model, duplicated assets, permissions ambiguity. | Unit tests for lifecycle/status and silent audio; E2E offline deterministic flow; supervised online Kokoro test only when service is available. | Required resources block render-ready; optional resources show placeholders; real WAV metadata is verified; no physical permissions are requested. | Keep orchestration behind proposal adapter; never alter original asset bytes or apply partial batch. |
| **6B.4 Editable timeline integration** | Apply an accepted proposal as ordinary scenes/elements/audio/subtitles using one store history transaction. | `src/store/useStudioStore.ts`, possibly `EditorView.tsx`, `Timeline.tsx`, `Inspector.tsx`; new transaction tests. | Reuse `applyProjects`, `beginHistoryAction/endHistoryAction`, `mediaTimeline.ts`, subtitle/audio utilities. | Overwriting user content, duplicate IDs, lost `media://` refs, inconsistent global/scene subtitle arrays. | Unit atomicity/rollback, IDs and ranges; E2E accept/reject, undo/redo, manual trim/move/split after AI creation, save/reload. | Accepted plan is fully editable; rejection/error leaves project unchanged; one undoable action; existing editor workflows pass. | Transaction guard rejects before mutation; revert only new adapter/store integration, never reset dirty work. |
| **6B.5 Preview and rendering integration** | Make accepted Project snapshots render through existing preview/Remotion paths with explicit resource preparation. | `src/components/SceneSvg.tsx`, `PreviewCanvas.tsx`, `src/video/PolihumanosComposition.tsx`, `scripts/render-project.mjs`, `scripts/ai-video-export-server.mjs` only for proven gaps. | Reuse shared frame evaluation, `media://` materialization and bundled Remotion FFmpeg/FFprobe. No second renderer. | Preview/render drift, missing media, black frames, audio/subtitle timing drift. | Unit frame parity helpers; E2E preview/export; real render/FFprobe; representative frame and audio checks. | Same accepted snapshot drives preview and MP4; missing resources fail clearly; source assets remain intact. | Disable new adapter render path and retain existing render script; do not alter prior evidence. |
| **6B.6 End-to-end audiovisual validation** | Validate a complete local production from prompt/script to editable project, render and QA report. | New/extended E2E fixture, `scripts/verify-media.mjs`, `scripts/verify-audio.mjs`, docs/output evidence; no mandatory source changes. | Existing Remotion, local services, Phase 5 QA patterns and human review protocol. | Passing metadata while visual/audio content is wrong, long render cost, Kokoro unavailable. | Full Vitest, typecheck, build, Studio/Recording E2E, Chromium, real render, FFprobe, decode, audio non-silence, representative frames, human review. | Complete report distinguishes automated PASS from human acceptance; no hidden service dependency; editable project survives reload. | Keep the feature flagged/experimental; preserve source project and evidence outside Git. |

## Recommended first implementation: 6B.1

The first code increment should be deliberately small:

1. introduce a proposal-level TypeScript contract;
2. add pure validation for source text, scenes, ranges, canvas and resource
   states;
3. write fixtures for deterministic `aiVideoPlan` and `DirectorView` outputs;
4. prove that no `Project` or store mutation occurs during proposal creation;
5. stop before changing the UI, schema version, Local AI service or renderer.

This increment can run with the Local AI Engine offline and does not depend on
the missing Colombia archive. It establishes the boundary needed by all later
subphases without risking existing editor behavior.

## Explicitly deferred

- 3D travel/map primitives and Three.js dependencies;
- word-level subtitle schema and highlighting;
- provider-backed image generation;
- remote/cloud AI;
- a generic multi-track schema;
- full Kokoro preview acceptance;
- publication/deployment automation.

## Approval needed before 6B.1

Approve a closed writable path list and test scope before implementation. The
recommended initial list is:

- `src/lib/aiDirectorContracts.ts`
- `src/lib/aiDirectorContracts.test.ts`
- `src/lib/aiDirectorValidation.ts`
- `src/lib/aiDirectorValidation.test.ts`

Existing application files should not be modified in the first increment unless
the tests demonstrate a necessary compatibility seam; any expansion should be
requested separately. No dependency, model, physical-device permission or
external service should be authorized for 6B.1.
