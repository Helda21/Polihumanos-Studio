# Phase 6B.3 — Multimedia Asset and Narration Orchestration

## Scope

Implemented in the isolated `feature/studio-ai-video-mvp` worktree. The phase adds a provider-independent, read-only orchestration layer to the existing Director IA proposal review. It does not implement a second editor, import pipeline, provider client, media renderer, or project mutation flow.

## Implemented

### Contracts and validation

- Added additive asset roles for dialogue, ambience, music and sound effects.
- Added optional scene association and resolution strategy to `DirectorAssetRequirement`.
- Added bidirectional scene/asset-reference validation.
- Preserved the existing proposal validator behavior for the D6B.1/D6B.2 planner. Its parsed value is now available to the orchestration layer so pending resources can be shown without making them executable.

### Orchestration module

`src/lib/aiDirectorAssetOrchestration.ts` provides project-to-catalog mapping for imported assets, media vault assets, audio assets and voice profiles; compatibility checks for kind, MIME, duration, resolution, availability and silent voices; versioned multimedia manifest creation; explicit provenance and unresolved dependency reporting; narration assignments with estimated, unverified timing; subtitle timing readiness with a two-line contract; lifecycle transition validation; immutable assignment, removal, provider-preparation, cancellation and retry operations; and duplicate-provider-job prevention without making network calls.

### Existing Director UI

`src/components/DirectorMultimediaPanel.tsx` is mounted below the current proposal review. It groups resource rows by scene, lets a user select compatible local resources/profile references, opens the existing Library import flow, and exposes narration/subtitle readiness. It uses the existing `useStudioStore` only for read-only project data, navigation and notices.

### Tests

- `src/lib/aiDirectorAssetOrchestration.test.ts`: 13 unit tests covering cataloging, deterministic manifests, missing/incompatible/silent resources, provider deferral, narration/subtitle honesty, profile references, immutable updates, lifecycle, duplicate prevention, manifest validation and retention of pending external proposals for review.
- `e2e/ai-director-assets.spec.ts`: 2 Chromium tests covering review without project mutation and explicit compatible assignment.

## Deliberate non-goals

- No automatic asset generation or provider invocation.
- No automatic import, timeline placement, scene creation, render or recording.
- No persistence of the manifest as a Project field.
- No claim of real audio/subtitle alignment before a verified WAV exists.
- No duplicate media library or second editor.

## Operational use

1. Open Director IA.
2. Plan a structured script, AI Video prompt or external proposal.
3. Review the proposal and inspect `Recursos de la propuesta`.
4. Select compatible local resources or open the existing Library to import explicitly.
5. Treat profile selection as preparation only; generate/import the real WAV through the existing guarded Voice/Local AI workflow.
6. Do not apply to the project until a later phase defines the human-approved adapter.

## Baseline protection

Before implementation, the 74 pre-existing dirty paths were copied and verified byte-for-byte outside the worktree at:

`D:\POLIHUMANOS_IA-phase6b3-baseline-6b3-20261229\phase6b3-baseline-manifest.json`

Manifest SHA-256: `1D7AC231DC82195FA74F7BF452E96690DD4550154CC975EC4913F2DE5F51122C`.
