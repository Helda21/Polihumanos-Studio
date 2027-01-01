# Phase 6B — Incremental Implementation Plan

This is a proposal only. Phase 6B was not started by the Phase 6A audit.

## Guardrails

1. Keep `Project` as the single source of truth.
2. Reuse `useStudioStore`, `SceneSvg`, `PolihumanosComposition`, media storage
   and the current Remotion render script.
3. Do not create a prototype editor, a second renderer or an AI-only flattened
   output path.
4. Do not add a dependency until the current React/Remotion/Vite versions and
   local/offline behavior are tested.
5. Keep imported/generated media outside Git and preserve original asset bytes.
6. Require explicit provider capability/permission status and human review.

## Recommended increments

### 6B.1 — Episode-to-Project adapter and validation

**Goal:** import a small episode configuration into ordinary Studio data.

Candidate paths, subject to a future approval:

- `src/lib/episodeProjectAdapter.ts`
- `src/lib/episodeProjectAdapter.test.ts`
- `src/lib/projectSchema.ts`
- `src/types/project.ts` only if an optional provenance field is needed
- `docs/PROJECT_SCHEMA.md`
- an isolated E2E fixture under `e2e/`

Convert episode scenes to media/text/graphic elements, audio tracks and phrase
subtitle cues. Validate contiguous ranges, local `media://` references,
canvas/FPS, text coverage and missing-resource severity. Do not import fixed
prototype `staticFile` paths.

**Acceptance:** an episode can be imported, reviewed, manually edited, saved,
reopened and rendered without losing asset IDs, source ranges or all narration
text. A missing optional visual asset produces an editable placeholder; a
missing required audio asset blocks render-ready status.

### 6B.2 — Shared deterministic visual presets

**Goal:** make Ken Burns, disclosure, title/closing and safe cinematic overlay
behavior available as editable elements/keyframes.

Reuse `src/lib/keyframes.ts`, `SceneSvg.tsx` and the Remotion composition.
Prefer a preset generator that writes ordinary project data over a special
renderer. Add safe-area and z-order validation so overlays cannot accidentally
cover subtitles or the main character.

**Acceptance:** each preset can be modified after creation; preview and render
match at representative frames; frame evaluation is deterministic; old projects
render unchanged.

### 6B.3 — Optional word alignment

**Goal:** support reliable word highlighting without losing phrase fallback.

Add a versioned optional word timing field to the project schema and migrate
old projects conservatively. Use actual local narration timestamps when
available. If alignment is unavailable, retain full phrase cues and state the
limitation.

**Acceptance:** every source word is covered exactly once in the alignment test;
the last cue remains visible through the end of the audio; two-line measured
layout remains within safe margins; preview and Remotion select the same word
at the same frame.

### 6B.4 — AI Director proposal/transaction layer

**Goal:** turn the current deterministic `aiVideoPlan` result into a reviewable,
reversible, provenance-aware operation.

Add a typed proposal envelope, capability checks, validation stages and one
undoable store transaction. Keep the current AIVideoStudio UI as the entry
point; do not create a new editor screen.

**Acceptance:** an accepted proposal produces an ordinary editable project;
rejecting it leaves the current project byte-equivalent at the project level;
invalid assets/ranges cannot be applied; provenance and provider locality are
visible; AI can be disabled and manual mode still works.

### 6B.5 — Semantic audiovisual QA

**Goal:** supplement metadata checks with deterministic content checks and a
human-review evidence packet.

Extend current verification scripts only after the render path is stable. Use
Remotion's bundled local `ffprobe.exe`/`ffmpeg.exe` resolver, representative
frames, audio non-silence/RMS checks and subtitle coverage. Keep perceptual
acceptance as a separate human decision.

**Acceptance:** a render report identifies duration, FPS, streams, decode status,
black-frame anomalies, audio anomalies, subtitle coverage and representative
frames. The report cannot mark perceptual quality as PASS based only on MP4
metadata.

## Test matrix

### Unit

- adapter conversion and schema migration;
- asset IDs and `media://` resolution;
- source-duration/range validation;
- phrase and optional word subtitle coverage;
- keyframe/effect determinism;
- overlay safe area and z-order;
- audio ducking and no-clipping envelope;
- transaction atomicity, undo and redo;
- provider capability and permission declarations.

### E2E

- manual project remains functional with AI disabled;
- import episode -> inspect -> edit -> save -> reload;
- add/move/trim/split an imported media clip after AI generation;
- modify a generated visual preset;
- reject proposal without altering the existing project;
- missing optional asset placeholder and missing required asset block;
- no physical-device permission from AI-only flow;
- render from the same accepted project snapshot;
- previous Studio and Recording E2E suites remain green.

### Real-media acceptance

At least one local render must be decoded fully with the bundled tools. Compare
preview and render at scene start, transition, subtitle boundary and final
frame. Keep the input asset manifest and output SHA-256 outside Git.

## Risks and mitigations

| Risk | Mitigation |
| --- | --- |
| Schema drift between prototype and Studio | One adapter; versioned migrations; no second runtime schema. |
| Timeline regressions | Use existing media timeline utilities and add old-project fixtures before edits. |
| Preview/render mismatch | Reuse deterministic frame helpers and compare representative frames. |
| Missing/remote assets | Capability states, placeholders, render-ready gate and local-only default. |
| Subtitle omissions | Word coverage tests, phrase fallback and final-cue acceptance. |
| Large bundle/GPU pressure | Lazy-load optional visual primitives; CPU-compatible Remotion baseline. |
| Unverified historical imagery | Provenance/disclosure fields and explicit asset licensing review. |
| AI accidental overwrite | Reviewable transaction, one history entry and rollback on validation failure. |
| Reference artifact mismatch | Obtain missing exact archives or record explicit substitution approval. |

## Complexity estimate

- 6B.1 adapter: medium, with the highest compatibility value.
- 6B.2 presets: medium, mostly reusable geometry and rendering seams.
- 6B.3 word alignment: medium/high because timing quality depends on available
  local alignment data.
- 6B.4 transaction/provenance: medium/high, security-sensitive.
- 6B.5 semantic QA: medium, with potentially high render time for long media.

The recommended first implementation is 6B.1 only. Request approval with a
closed file list and test commands before changing code.
