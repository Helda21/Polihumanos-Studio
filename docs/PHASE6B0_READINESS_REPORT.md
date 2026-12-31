# Phase 6B.0 — AI Director Integration Readiness Report

Date: 2026-12-29  
Worktree: `D:\POLIHUMANOS_IA-worktrees\studio-ai-video-mvp`  
Branch: `feature/studio-ai-video-mvp`  
Expected and observed HEAD: `9368eccd69f0f08aae41ae5c7cfcc80110e5811a`

## Decision

**GO, with a closed scope, for Phase 6B.1: deterministic AI Director contracts,
validation and an episode-to-Project adapter.** This increment can be developed
and tested without a running TTS service, missing prototype archives or new
dependencies.

**NO-GO for full provider-backed narration, exact prototype parity or a
production AI asset-generation workflow** until the Local AI/Kokoro acceptance
path and the missing reference artifacts are resolved. This distinction keeps a
missing optional service from blocking the schema/adapter work while preventing
an unverified voice or prototype result from being declared ready.

## Protection and baseline

The audit was performed only in the isolated worktree. The observed state is:

- 22 tracked files modified before this phase;
- 25 pre-existing untracked files;
- six Phase 6A documents already present;
- no source-code changes introduced by Phase 6B.0 before these four reports.

The Phase 6A external checkpoint remains the preservation reference:

`D:\POLIHUMANOS_IA-phase6a-baseline-20261228\phase6a-baseline-manifest.json`

Manifest SHA-256:
`C14010C115A2A8367AD188AFE10BEF044278B0CDDB3C351E1A6C2928089F318F`.
Its 47 pre-audit paths still match byte-for-byte (`47/47`). The four reports
created by Phase 6B.0 are new documentation outputs and are not part of that
older checkpoint. No reset, clean, stash, commit, merge or dependency install
was performed.

## Existing implementation verified

### Director IA

`src/components/DirectorView.tsx` currently provides:

1. deterministic `parseStructuredScript` input using `ESCENA`, `Lugar` and
   `SPEAKER: text` lines;
2. `sceneFromStructured()` conversion into `Scene`, character and dialogue
   `TimelineElement` values;
3. an editable scene plan before application;
4. validated JSON import through `parseProject()`;
5. direct application to the current project using `updateProject()`;
6. local voice-profile selection by speaker/character;
7. sequential local TTS generation through `runSequentialBatch()`;
8. one `AudioAsset` and one `AudioTrack` per generated line;
9. phrase subtitle timing derived from the measured generated duration;
10. cancellation, one retry and visible queue status;
11. human-facing “Abrir en editor” and no automatic publication.

The implementation is reusable, but its plan is an array of `Scene` objects,
not a versioned AI proposal. Applying a plan is a direct project patch; there
is no persisted provenance, explicit asset-requirement state or atomic
proposal-review transaction.

### AI Video Studio

`src/components/AIVideoStudio.tsx` and `src/lib/aiVideoPlan.ts` currently
provide:

- deterministic prompt parsing, including format, duration, topic, historical
  episode detection and exact narration extraction;
- manual and prompt modes that converge on `buildAIVideoProject()`;
- vertical 1080×1920, horizontal 1920×1080 and square 1080×1080 formats;
- deterministic scene beats, character/object/text elements, camera motion,
  transitions, keyframes and phrase subtitle cues;
- local Kokoro voice generation, WAV inspection, measured phrase-duration
  alignment and audio-track creation;
- a shared `SceneSvg` preview and a local Remotion export service;
- a “Hybrid Editor” handoff using the shared Studio view and store;
- explicit offline state: preview/generation buttons are disabled when the
  Local AI Engine is not online.

This is already an editable-project path, not a duplicate editor. Its main
architectural gap is that the generated plan is applied as a whole project
without a general proposal envelope, provider capability record, provenance or
atomic validation result. `buildAIVideoProject()` also initializes generated
project `assets` and `mediaAssets` as empty arrays, which is safe for its
current generated-video flow but must be treated as a data-loss risk if reused
for additive generation on a project containing user media.

## Shared architecture decision

The following existing modules remain the source of truth:

| Concern | Existing module | Phase 6B.1 decision |
| --- | --- | --- |
| Project state/history | `src/store/useStudioStore.ts` | Reuse. Add a transaction wrapper only after contract tests define its boundary. |
| Project schema | `src/types/project.ts`, `src/lib/projectSchema.ts` | Do not introduce a second saved-project schema. Add fields only through migration if a requirement cannot be represented otherwise. |
| Assets | `src/lib/mediaStorage.ts`, `src/lib/projectPersistence.ts` | Reuse `media://`, IndexedDB and transfer manifests. Keep generated-resource status explicit. |
| Timeline | `Scene.elements[]`, `AudioTrack[]`, `SubtitleCue[]` | Reuse current model for 6B.1; do not add `TimelineTrack[]` in this increment. |
| Preview | `src/components/PreviewCanvas.tsx`, `src/components/SceneSvg.tsx` | Reuse. Do not create an AI-only renderer. |
| Render | `src/video/PolihumanosComposition.tsx`, `src/video/Root.tsx`, `scripts/render-project.mjs` | Reuse the existing Remotion path and resource materialization. |
| Audio | `src/lib/localAi.ts`, `src/lib/audioTimeline.ts`, `AudioTrack` | Reuse with explicit provider/service status. |
| Human approval | Existing UI buttons and notices | Strengthen around a proposal/validation result; no auto-publication. |

## Artifact availability

The exact requested files were searched under the authorized scratch directory,
the isolated worktree and the Phase 6A checkpoint:

- `polihumanos-video-source.zip`: **not found**.
- `Polihumanos_Studio_Anexo_02_Palabras_Que_Despiertan.md`: **not found**.

Available alternatives are:

- `palabras-que-despiertan-hardened.zip`, SHA-256
  `6C0E6913ADDA0C59C9A6820F1DE249DD7EDF14FA58722EC51D34F0C66DADA830`;
- `palabras-que-despiertan-source.zip`, SHA-256
  `B61D75411061298F4AFC59C3427747D4BD800A636976DE0CF393E9394BFC7253`;
- `Polihumanos_Studio_Anexo_02_Palabras_Que_Despiertan.docx`, SHA-256
  `84E893C212D3D16DBB8590CBF3BBB6E8B8454FB7D286AB0F26648F69B633EF30`.

**Classification:** non-blocking for 6B.1 contract/adapter work; blocking for
claims about exact Colombia prototype assets, licensing or byte/content parity.
No missing content was fabricated and no archive code was executed.

## Baseline failures and classification

### Full Chromium run: two `page.goto('/')` timeouts

The current Phase 6A run recorded 16/18 passing tests. The two failures were
AI Video Studio tests timing out during the initial navigation. The same suite
had passed those flows when run targeted, except for the independent Kokoro
prelisten assertion. This pattern is consistent with cold Vite/web-server
startup/test infrastructure instability, not evidence of a deterministic
application assertion failure. It remains a test-environment instability until
reproduced under a controlled warm-server run; it must not be hidden by filters.

### Targeted AI run: Kokoro prelisten disabled

The failing assertion expects `Preescuchar voz` to become enabled. The actual
button remains disabled because `AIVideoStudio.tsx` explicitly requires
`localAI.status.connection === 'online'`. The recorded browser context shows
the button disabled for the full timeout. The Local AI service was not running
for that targeted test, so this is a missing-service precondition, not evidence
that the button can generate a voice without the service.

**Classification:** an integration/acceptance blocker for real Kokoro preview;
not a blocker for deterministic 6B.1 contract tests. Tests must retain the
requirement instead of enabling a fake preview or weakening the assertion.

## Phase 6B.1 readiness gate

Proceed only with the following closed objective:

- define a typed proposal/validation contract around existing plan data;
- convert one deterministic episode/plan into ordinary Studio project data;
- report missing resources as explicit warnings or blocking errors;
- preserve current project data and asset references;
- test accept/reject/invalid-range behavior without Local AI;
- leave `DirectorView` and `AIVideoStudio` behavior unchanged until adapter
  tests establish compatibility.

Do not include word-alignment, provider-backed asset generation, 3D maps, new
timeline architecture or full Kokoro acceptance in 6B.1.

## Documents created by Phase 6B.0

- `docs/PHASE6B0_READINESS_REPORT.md`
- `docs/AI_DIRECTOR_CURRENT_STATE.md`
- `docs/AI_DIRECTOR_TARGET_WORKFLOW.md`
- `docs/PHASE6B_IMPLEMENTATION_ROADMAP.md`

Phase 6B.0 stops here and waits for explicit approval before any 6B.1 source
modification.
