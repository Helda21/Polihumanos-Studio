# Phase 6B.3 — Validation Report

## Validation boundary

This report records D6B.3 orchestration validation. It does not certify provider generation, physical recording, final subtitle alignment, timeline application, or audiovisual render parity.

## Required checks

| Check | Result | Evidence |
| --- | --- | --- |
| TypeScript typecheck | PASS | `npm.cmd run typecheck` |
| Full Vitest suite | PASS | `npm.cmd test` — 29 files, 134/134 |
| D6B.3 unit tests | PASS | `src/lib/aiDirectorAssetOrchestration.test.ts` — 13/13 |
| Production build | PASS | `npm.cmd run build` — existing >500 kB chunk warning only |
| D6B.3 Chromium E2E | PASS | `e2e/ai-director-assets.spec.ts` — 2/2 |
| Full Chromium E2E | PASS with known pre-existing exception | `npm.cmd run test:e2e` — 21/22; only Kokoro prelisten remains disabled while Local AI is offline |
| Diff whitespace | PASS | `git diff --check` — exit 0; existing LF/CRLF warnings on Timeline/mediaTimeline only |

## What the tests establish

- Compatible existing media resolves by stable ID and records provenance.
- Missing, incompatible, low-resolution and silent resources remain explicit.
- Manual import and provider work are separate pending states.
- Voice profile selection never creates a WAV and remains `awaiting-provider`.
- Narration text is preserved exactly; timing is estimated and unverified.
- Subtitle references and verification claims are validated.
- Lifecycle transitions, cancellation, retry and duplicate provider preparation are guarded.
- The panel can assign a compatible profile without mutating the Project or timeline.

## Integrity

- Worktree branch: `feature/studio-ai-video-mvp`.
- HEAD: `9368eccd69f0f08aae41ae5c7cfcc80110e5811a`.
- External pre-edit checkpoint: 74/74 files verified byte-for-byte.
- After implementation: 0 unexpected changes among those 74 files; the five intended existing paths are `DirectorPlanningPanel.tsx`, `aiDirectorContracts.ts`, `aiDirectorValidation.ts`, `aiDirectorPlanner.ts` and `styles.css`.
- D6B.3 added exactly nine paths: the orchestration module/test, multimedia panel, E2E test and five D6B.3 documents.
- `package.json` and lockfiles were not changed; no dependencies were installed.
- Original `D:\POLIHUMANOS_IA` remains on `feature/v0.2-graphics-editor-pro` at the same HEAD and was not written.

## Limitations

The manifest is currently proposal-review state held in component memory. It is not yet persisted, applied to a Project, consumed by Remotion, or backed by a generation queue. Those actions require the next approved phase.

## Full E2E exception

`e2e/ai-video-studio.spec.ts` still times out waiting for `Preescuchar voz` to become enabled and a local `blob:` audio URL. This is the previously reported Kokoro preview limitation: no Local AI service is available in the browser test environment. D6B.3 did not touch that path, weaken the assertion, change the voice provider, or claim a real preview.

## D6B.4 recommendation

GO for D6B.4 planning/design review, with the full-E2E Kokoro exception carried forward. NO-GO for automatic production integration until a human-approved adapter contract defines how an accepted manifest becomes editable Project content and how real narration/subtitle evidence is verified.
