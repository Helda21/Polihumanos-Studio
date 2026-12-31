# Phase 6A — Baseline and Audit Execution Report

Date: 2026-12-29  
Worktree: `D:\POLIHUMANOS_IA-worktrees\studio-ai-video-mvp`  
Branch: `feature/studio-ai-video-mvp`  
HEAD: `9368eccd69f0f08aae41ae5c7cfcc80110e5811a`

## Protection checkpoint

Before this audit, the dirty worktree was recorded without reset, clean or
stash. The external checkpoint is:

`D:\POLIHUMANOS_IA-phase6a-baseline-20261228`

The manifest is:

`D:\POLIHUMANOS_IA-phase6a-baseline-20261228\phase6a-baseline-manifest.json`

Manifest SHA-256:

`C14010C115A2A8367AD188AFE10BEF044278B0CDDB3C351E1A6C2928089F318F`

It contains the 47 pre-audit changed paths: 22 tracked modifications and 25
untracked files. A byte-for-byte verification produced `47/47` matching files
and zero failures. The checkpoint includes the source branch, HEAD, status,
sizes and SHA-256 values. It does not include the six audit documents created
by this phase; those documents were created after the preservation checkpoint
and are intentionally identifiable as new audit outputs.

## Worktree state

The current source changes remain present and were not rewritten. The status
contains the same 22 tracked modified files and 25 pre-existing untracked files,
plus the following six intentional audit deliverables:

- `docs/PHASE6A_ARCHITECTURE_AUDIT.md`
- `docs/PROTOTYPE_COMPATIBILITY_MATRIX.md`
- `docs/REUSABLE_COMPONENTS_INVENTORY.md`
- `docs/AI_DIRECTOR_INTEGRATION_ARCHITECTURE.md`
- `docs/PHASE6A_BASELINE_REPORT.md`
- `docs/PHASE6B_IMPLEMENTATION_PLAN.md`

No source media, dependency folder, checkpoint, snapshot or prior Phase 5
render was modified.

## Current verification

These checks were run against the current dirty worktree, not against a clean
checkout:

| Check | Result | Evidence/qualification |
| --- | --- | --- |
| `npm.cmd run typecheck` | PASS | Exit code 0. |
| `npm.cmd test -- --run` | PASS | 25 files, 97 tests. |
| `npm.cmd run build` | PASS | Vite build succeeded; existing large-JS-chunk warning remains. |
| Full Chromium E2E | 16/18 PASS | Two AI page-load timeouts occurred in the full run; no source was changed. |
| Targeted AI E2E | 2/3 PASS | The remaining failure is the known Kokoro preview button disabled because Local AI is not online. |
| Studio/Recording E2E in the full run | PASS | The 16 passing tests include the Studio and Recording paths. |
| `git diff --check` | No whitespace errors | Existing LF→CRLF warnings remain for `Timeline.tsx` and `mediaTimeline.ts`. |
| Remotion/FFmpeg availability | PASS locally | Remotion compositor package includes `ffmpeg.exe` and `ffprobe.exe`; no global commands were found. |
| Fresh Phase 6A render | NOT RUN | This phase is an audit; previous Phase 5 render evidence was preserved and not overwritten. |

The earlier Phase 5 report states 17/18 Chromium tests and a passing MP4
acceptance render. Those are **previously reported**, not silently substituted
for the current 16/18 full-run result.

## Preserved Phase 5 media evidence

Existing file, not regenerated or overwritten:

`output/fase5-audiovisual-acceptance/fase5-audiovisual-acceptance-clean-v2.mp4`

Reported size: 438,367 bytes. Reported SHA-256:
`5473883F01E8012D67C12D8A7A04FEAE67A41D7486ACCBBA3A1918D49DBDBB75`.
Its associated FFprobe evidence reports H.264 1080x1920 at 30 FPS and AAC
48 kHz stereo for approximately 4.5 seconds. No new audiovisual acceptance is
claimed in Phase 6A.

## Reference artifact evidence

Available files and hashes are recorded in
`PROTOTYPE_COMPATIBILITY_MATRIX.md`. The exact `polihumanos-video-source.zip`
and exact Annex Markdown file are missing. The hardened ZIP and specification
were sufficient to inspect the architecture patterns, but the missing
Colombia archive prevents a complete asset/license/content audit of that
prototype.

## Findings

1. The Studio already has a shared manual/AI project path and does not need a
   second editor.
2. The existing project model is suitable for an adapter MVP, but not yet a
   generic multi-track NLE contract.
3. The prototype's strongest reusable parts are pure deterministic helpers:
   audio ducking, roulette physics, subtitle timing/validation ideas and
   configurable scene effects.
4. Word-level subtitle alignment, map primitives, AI transaction provenance
   and semantic render QA remain gaps.
5. The current Local AI/Kokoro preview limitation remains outside this audit's
   scope and was not disguised as a pass.

## Decision and blockers

**Phase 6A: READY for architecture review; Phase 6B: BLOCKED pending approval.**

No Phase 6B implementation, dependency installation, prototype merge or source
commit was performed. Before using the missing reference assets, supply the
exact Colombia ZIP and Annex Markdown, or explicitly approve using the
available substitutes with their recorded hashes. Before implementation,
approve the incremental Phase 6B plan and its exact writable paths.
