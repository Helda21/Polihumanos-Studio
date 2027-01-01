# Phase 6B.1 — Validation Report

## Automated results

Executed in `D:\POLIHUMANOS_IA-worktrees\studio-ai-video-mvp`:

| Check | Result |
| --- | --- |
| `npm.cmd run typecheck` | PASS |
| Targeted AI Director tests | PASS, 2 files / 14 tests |
| Full Vitest | PASS, 27 files / 111 tests |
| `npm.cmd run build` | PASS |
| `git diff --check` | PASS, exit 0; two pre-existing LF/CRLF warnings |
| AI Director Chromium E2E | 1/3 PASS |

The targeted count includes the explicit store-purity test. The complete suite
preserves all 97 pre-existing tests and adds 14 new tests.

## E2E limitations

The relevant AI Video Studio E2E run was not hidden or filtered:

1. `prepara un video editable...` timed out at `page.goto('/')` after 60
   seconds. This is a web-server/Vite startup or navigation instability; the
   failure occurred before the AI Director flow executed.
2. `expone las tres voces...` found the prelisten button disabled. The component
   intentionally disables it while `localAI.status.connection !== 'online'`;
   the Local AI Engine was not available for this run.
3. `convierte un brief historico...` passed in 6.4 seconds.

These are environment/service limitations, not failures in the new pure
contracts or adapter. They remain blockers for claiming complete browser and
real-Kokoro acceptance. Existing tests were not weakened.

## Acceptance mapping

| Criterion | Status | Evidence |
| --- | --- | --- |
| Versioned domain contracts | PASS | `aiDirectorContracts.ts` and schema tests. |
| Runtime validation | PASS | Structured schema/semantic errors and warnings. |
| Deterministic adapter | PASS | Structured-script and prompt adapter tests. |
| Provenance correctness | PASS | Deterministic parser/input hash assertions. |
| Invalid proposal cannot mutate state | PASS | Pure validation and shared-store immutability test. |
| Existing unit tests preserved | PASS | 111/111 total. |
| Typecheck/build | PASS | Exit code 0. |
| Director UI browser flow | PARTIAL | One historical E2E passed; one navigation timeout. |
| Kokoro preview | BLOCKED | Local AI service unavailable; button correctly disabled. |
| External AI generation | NOT USED | No providers, network calls or models added. |

## Changed-file scope

Only five new source/test files and four requested documentation files were
added. Existing application files, package manifests, lockfiles, checkpoints,
snapshots and the original project were not modified.

## Recommendation for Phase 6B.2

**GO — deterministic-only prompt-to-script and scene planning, pending explicit
approval.** It may build on the new proposal contract without enabling external
providers or requiring Kokoro. Provider-backed generation, real narration
orchestration and any UI/store mutation should remain out of scope until a
separate approval and stable Local AI/browser test preconditions exist.

Phase 6B.1 stops here. No Phase 6B.2 code has been started.
