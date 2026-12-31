# AI Director timeline adapter

## Contract

`src/lib/aiDirectorTimelineAdapter.ts` is the D6B.4 boundary between a
reviewed Director proposal and the ordinary Polihumanos Studio project model.
It accepts:

- `DirectorPlanProposal` from the deterministic/provider-independent planning
  contracts;
- `DirectorMultimediaManifest` from D6B.3 resource orchestration;
- the current native `Project` as the source of reusable local assets.

It returns a `MaterializationPlan` with no store side effects.

```ts
createMaterializationPlan(proposal, manifest, sourceProject): MaterializationPlan
validateMaterializationPlan(plan, currentSourceProject?): DirectorValidationIssue[]
createMaterializationApproval(planId): MaterializationApproval
applyMaterializationPlanToProjects(projects, currentProjectId, plan, approval?): MaterializationApplyResult
isMaterializationPlanCurrent(plan, sourceProject): boolean
```

## Plan identity and freshness

The plan ID is deterministic for the proposal ID, source-project fingerprint
and manifest fingerprint. The source fingerprint covers the project identity,
update marker, schema, scene element ranges/references, and asset metadata.
The manifest fingerprint covers requirements, assignments, narration and
subtitle readiness.

The application path recomputes the source fingerprint. A changed project,
changed active project, missing source project, invalid plan, missing approval
or duplicate generated project blocks the operation.

This distinguishes a dry-run preview from an approved mutation. A stale plan
must be previewed again; descendant or similar data is never accepted merely
because it looks related.

## Status and resource policy

`MaterializationStatus` is either `ready` or `blocked`.

Blocking conditions include:

- proposal or manifest validation errors;
- missing required assignments;
- incompatible or silent audio;
- unsupported visual resource mapping;
- invalid project schema;
- invalid frame/duration result;
- stale or missing source during application;
- absent or mismatched explicit approval.

Optional unresolved resources are retained in `summary.unresolvedOptional` and
generate a warning. The current D6B.4 policy does not insert a visual fake or
placeholder, because the generated project must not imply that an unavailable
asset was materialized. A later product decision may add an editable
placeholder type, but it must be schema-backed and separately tested.

## Timing and native entities

Scene offsets are calculated from proposal scene order. Each materialized
range is clamped to the scene duration and the project FPS frame duration.
Existing media references, source start/end and speed are preserved when a
video is mapped. Audio clips use the real `AudioAsset` duration when available
and are clipped to the generated project duration. Subtitle cues use phrase
durations from the manifest and retain `estimated` timing unless reliable
audio alignment is explicitly present.

The adapter never claims verified subtitle timing from character count alone.
It emits `SUBTITLE_TIMING_ESTIMATED` so the editor/reviewer can align cues after
the actual WAV is available.

## Atomicity boundary

`applyMaterializationPlanToProjects` returns the original `projects` array
reference on validation failure. On success it returns a new array containing
the unchanged source and the new parsed project. The UI then calls the existing
`useStudioStore.addProject` action, which is the single store mutation and
history/persistence integration point for the new project.

There is no mutation during plan creation, manifest review, or preview. The
approval button is the only D6B.4 UI action that can request insertion.

## Compatibility

The output uses schema `0.4.0` and existing fields:

- `Scene.elements[]`;
- `Scene.subtitles[]`;
- `Project.subtitles[]`;
- `Project.audioTracks[]`;
- `Project.assets`, `mediaAssets`, `audioAssets` and `voiceProfiles`;
- existing format, resolution, FPS, export and production metadata.

It does not introduce a parallel project schema, a parallel media library, a
parallel timeline or a special AI renderer.

## Tests

`src/lib/aiDirectorTimelineAdapter.test.ts` covers:

1. multiple scene mapping to native image/video/audio/subtitle entities;
2. frame-safe move and trim using existing media timeline utilities;
3. honest estimated subtitle timing;
4. required-resource blocking;
5. optional unresolved-resource reporting without invented files;
6. invalid manifest blocking;
7. stale source and explicit approval requirements;
8. atomic insertion, source preservation and duplicate rejection;
9. compatibility with the existing persistence schema.
