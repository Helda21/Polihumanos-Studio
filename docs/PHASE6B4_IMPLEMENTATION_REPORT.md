# Phase D6B.4 - AI Director proposal-to-timeline integration

## Scope

D6B.4 connects the already reviewed Director IA proposal and multimedia
manifest to the existing editable `Project` model. It does not create a second
editor, a second timeline, a second renderer, or a provider invocation.

The implementation is intentionally split into a pure planning layer and one
explicit UI mutation:

```text
DirectorPlanProposal + DirectorMultimediaManifest
        -> pure MaterializationPlan (dry run)
        -> user review and explicit approval
        -> fresh revalidation against the active source Project
        -> existing useStudioStore.addProject(Project)
        -> existing Editor / Preview / Remotion pipeline
```

## Files

### Added

- `src/lib/aiDirectorTimelineAdapter.ts`
- `src/lib/aiDirectorTimelineAdapter.test.ts`
- `src/components/DirectorMaterializationPanel.tsx`
- `e2e/ai-director-materialization.spec.ts`
- `docs/AI_DIRECTOR_TIMELINE_ADAPTER.md`
- `docs/AI_DIRECTOR_MATERIALIZATION_WORKFLOW.md`
- `docs/PHASE6B4_VALIDATION_REPORT.md`

### Modified

- `src/components/DirectorMultimediaPanel.tsx`: emits its current manifest to
  the parent review flow.
- `src/components/DirectorPlanningPanel.tsx`: keeps the manifest in review
  state and mounts the D6B.4 preview below the multimedia panel.
- `src/lib/aiDirectorTimelineAdapter.ts`: source-project existence is checked
  again during application.
- `src/styles.css`: styles for the materialization preview, status, clip list,
  warnings and approval action.

No project schema, media bytes, renderer, Local AI service, Recording Studio,
or original repository was modified by this phase.

## Native mapping

The adapter creates ordinary Studio entities:

- proposal scenes -> `Project.scenes[]`;
- local imported images -> `Scene.elements[]` with `kind: 'object'` and the
  original `assetId`;
- local videos/media -> `Scene.elements[]` with `kind: 'media'`, source bounds
  and the original media reference;
- real non-silent audio assets -> `Project.audioTracks[]`;
- narration phrases -> `Scene.subtitles[]` and the project subtitle collection;
- proposal output -> existing format, resolution and FPS fields;
- proposal source and provenance -> existing `scriptSource` and project
  metadata fields where those fields already exist.

No fake media file, blob URL, remote URL or profile-only audio is generated.
Subtitle timing is marked estimated unless the manifest explicitly carries
verified timing and alignment. The current orchestrator does not manufacture
word alignment.

## Safety properties

- `createMaterializationPlan` is pure and does not call the store.
- Missing required resources produce `blocked`; the UI disables creation.
- Optional unresolved resources are reported in the summary and do not create a
  fake placeholder or fake file.
- The source project is never replaced; accepted output is a new project ID.
- The apply function requires a user approval object tied to the plan ID.
- The active project must still be the source project and its fingerprint must
  still match the preview.
- The schema is parsed before a plan can become `ready`.
- Duplicate materialization IDs are rejected and the input project array is
  returned unchanged on failure.
- The click handler rebuilds the plan immediately before applying it, then
  delegates the actual project insertion to the existing `addProject` store
  action. That action selects the new project and opens the existing editor.

## Current limitations

- The D6B.4 plan is a local deterministic materialization step. It does not
  generate images, videos or narration.
- A selected voice profile is not treated as a real audio asset. A real local
  non-silent `AudioAsset` must be assigned before the plan is render-ready.
- Subtitle timing is intentionally estimated until verified WAV alignment is
  available.
- The adapter represents the proposal using the existing scene/elements/audio
  model. It does not introduce `TimelineTrack[]`.
- D6B.4 does not run a Remotion render. Render and audiovisual acceptance remain
  a later validation step after the accepted project is edited or after the
  next approved phase.

## Validation status

The targeted D6B.4 unit suite and the two new Chromium E2E scenarios pass. The
complete regression passed with 144/144 Vitest tests, the production build and
typecheck passed, and Chromium finished 23/24 because of the previously known
Kokoro offline prelisten failure. Full evidence is recorded in
`docs/PHASE6B4_VALIDATION_REPORT.md`.

No commit was created. The worktree remains available for review on
`feature/studio-ai-video-mvp`.
