# Phase 6A — AI Director Integration Architecture

## Purpose

AI Director is an optional project-authoring assistant. It must produce the
same editable structures a human would create and must never turn an AI result
into an opaque MP4-only project. Manual mode remains complete and usable with
AI disabled and without internet access.

## Existing entry points

- `src/components/AIVideoStudio.tsx`: prompt/script UI, direction controls,
  preview and export entry point.
- `src/lib/aiVideoPlan.ts`: deterministic plan parsing and editable Project
  construction.
- `src/components/DirectorView.tsx`: deterministic script import, local TTS
  queue and project creation.
- `src/store/useStudioStore.ts`: shared project application, persistence and
  history.
- `src/components/PreviewCanvas.tsx` and `src/video/PolihumanosComposition.tsx`:
  shared preview/render path.

These are the integration points to strengthen. A second editor or AI-specific
renderer is not required and would be rejected by this architecture.

## Proposed data flow

```text
prompt/script
    -> deterministic or provider-backed PlanProposal
    -> capability + content + asset validation
    -> human review of editable operations
    -> reversible ProjectTransaction
    -> shared useStudioStore / Project
    -> PreviewCanvas and Remotion render snapshot
    -> media QA report and editable project persistence
```

### Plan proposal

Proposed fields (not implemented in Phase 6A):

```ts
type DirectorPlanProposal = {
  schemaVersion: number;
  id: string;
  source: { kind: 'prompt' | 'script' | 'import'; textHash: string };
  provider: { id: string; mode: 'deterministic' | 'local' | 'cloud'; model?: string };
  projectIntent: { title?: string; language?: string; canvas: CanvasConfig };
  scenes: DirectorSceneProposal[];
  assets: DirectorAssetRequest[];
  warnings: DirectorWarning[];
  provenance: ProvenanceRecord[];
};
```

The proposal is not a saved `Project` until it passes validation. It should be
serializable for review and should contain no credentials or private file
bytes.

### Transaction application

Applying a proposal should create a single reversible batch over the current
store, using existing store history where possible. The transaction must:

1. validate project schema, asset references, time bounds, canvas and source
   capabilities;
2. resolve existing assets or return explicit pending-resource warnings;
3. create ordinary scenes/elements/audio tracks/subtitle cues/keyframes;
4. preserve user-created content unless the user approves replacement;
5. record before/after project hashes and provenance;
6. commit one undoable history entry only after all validations pass;
7. leave the original project unchanged if any required operation fails.

No operation may silently replace a source asset with a flattened render.

## Shared source of truth

The current `Project` remains the runtime source of truth. The proposal is an
input artifact, and the MP4 is an output derivative. Preview, timeline and
Remotion must all read the same project snapshot. Any new proposal-only fields
must either be persisted as provenance or be converted to ordinary project
fields before the proposal is accepted.

The present model can support the first increment through `Scene.elements[]`,
`AudioTrack[]`, `SubtitleCue[]` and keyframes. A future generic track model may
be useful, but it must be introduced through a migration and cannot be a
parallel timeline hidden from the existing editor.

## Asset and provider boundaries

### Asset resolver

Use `src/lib/mediaStorage.ts` and the existing `media://` contract. A plan may
request an asset, but the resolver must distinguish:

- an existing local asset;
- a user-authorized import pending storage;
- a generated local asset with provenance;
- a remote/unavailable asset;
- a missing or invalid reference.

Remote URLs must not become implicit persistent dependencies. Render preparation
must materialize only validated local resources and retain the original asset
reference.

### Providers

Provider adapters should expose capabilities and locality explicitly:

```ts
type AIProviderCapability = {
  id: string;
  locality: 'local' | 'browser-permission' | 'remote';
  installed: boolean;
  supports: Array<'script' | 'tts' | 'image' | 'alignment'>;
  requiresUserPermission: boolean;
};
```

The Local AI Engine and Kokoro path remain optional and loopback-only. A
missing provider must produce a clear pending capability, not a fake success.
No paid service, global install, heavy model download or cloud requirement is
part of this architecture.

## Validation stages

1. **Draft:** syntax, language and required text are present.
2. **Editable:** every generated operation maps to a supported Project field;
   no flattened-only output; asset references are resolvable or explicitly
   pending.
3. **Render-ready:** frame/range bounds, source durations, FPS, canvas, audio
   and subtitle constraints pass.
4. **Rendered:** Remotion output has the expected streams and duration.
5. **QA-reviewed:** media checks and human visual/audio review are recorded
   separately. Metadata alone is not perceptual acceptance.

Warnings need severity (`info`, `warning`, `blocking`) and source provenance.
An absent optional visual asset may remain editable with a visible placeholder;
a missing required narration must block render-ready status.

## Persistence and recovery

Persist the accepted Project with the existing project persistence mechanisms.
Persist the proposal and provenance separately only if the user chooses to
keep the generation record. Never put large media bytes or credentials in
localStorage. Async save ordering must prevent a rapid reload from losing the
latest accepted transaction.

For recovery, store an immutable render snapshot and a project/asset manifest
outside the source repository's Git-tracked files. Recovery must restore the
editable project, not just the MP4.

## Security and content requirements

- Validate all AI-generated paths, URLs, IDs and numeric ranges.
- Reject path traversal and untrusted executable archive content.
- Keep API keys server-side if a remote adapter is ever approved.
- Keep historical text/source metadata separate from editorial explanation.
- Mark generated illustrations as stylized; never present them as archival
  photographs or authentic historical documents.
- Require human publication approval.

## Required test strategy

### Unit tests

- proposal parsing and deterministic output;
- schema migration and backward-compatible project conversion;
- transaction atomicity and rollback on invalid asset/range;
- stable `media://` asset references;
- subtitle word coverage and phrase fallback;
- provider capability and permission declarations;
- identical frame evaluation in preview and Remotion helpers.

### E2E tests

- prompt/script to editable project without AI service;
- review and reject/accept proposal;
- accepted project can be manually edited;
- save/reload retains provenance and project data;
- missing optional asset shows placeholder without crashing;
- missing required resource blocks render;
- no physical-device permission is requested by AI-only flow;
- export reads the accepted project snapshot.

### Media acceptance

Use real local Remotion render plus the bundled `ffprobe.exe` resolver. Test
semantic frames at scene boundaries, subtitle coverage through the final word,
audio presence/non-silence and no unexpected black frames. Keep human
perceptual review distinct from automated checks.

## Incremental decision

First implement an adapter and transaction around the current deterministic
`aiVideoPlan` path. Add prototype primitives one at a time only when they map
to editable Studio data and have preview/render parity tests. Do not start with
3D, cloud generation, or a generic second timeline.
