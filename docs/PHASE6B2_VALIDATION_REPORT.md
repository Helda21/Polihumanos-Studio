# Phase 6B.2 — Validation Report

Worktree: `D:\POLIHUMANOS_IA-worktrees\studio-ai-video-mvp`  
Branch: `feature/studio-ai-video-mvp`  
Baseline HEAD: `9368eccd69f0f08aae41ae5c7cfcc80110e5811a`

## Automated validation

| Check | Result | Evidence |
| --- | --- | --- |
| `npm.cmd run typecheck` | PASS | Exit code 0 after planner and UI integration. |
| Targeted planner/contracts/adapter tests | PASS | 3 files, 24 tests. |
| Full Vitest | PASS | 28 files, 121 tests. The 111-test D6B.1 baseline remains passing and 10 planner tests were added. |
| `npm.cmd run build` | PASS | Vite build succeeded. Existing large-JS-chunk warning remains. |
| `git diff --check` | PASS | Exit 0; only pre-existing LF/CRLF warnings for `Timeline.tsx` and `mediaTimeline.ts`. |
| D6B.2 Chromium E2E | PASS | 2/2 tests. |
| AI Video Studio Chromium regression | PARTIAL | 4/5 passed. |

## E2E evidence

The new `e2e/ai-director-planning.spec.ts` verifies:

- deterministic prompt planning reaches human review;
- horizontal output reports `1920×1080`;
- localStorage is unchanged by planning;
- natural-language brief remains in `Esperando proveedor` without a fabricated
  proposal;
- no physical-device permissions are requested by the flow.

The AI Video Studio regression passed its deterministic prompt/manual flow and
historical brief flow. The only failure is the previously known Kokoro
prelisten test: `Preescuchar voz` remains disabled because the Local AI Engine
was not online. The test was retained and not weakened.

## Protection evidence

The pre-edit checkpoint is:

`D:\POLIHUMANOS_IA-phase6b2-baseline-6b2-20261229\phase6b2-baseline-manifest.json`

Manifest SHA-256:

`12C87F5AD2A2281B4ABFD5FA879AA6864041F2B6372A8886FB761BFF3C73282B`

It captured the 66-path starting state and verified `66/66` byte-for-byte
before implementation. No reset, stash, clean, commit, dependency install,
merge, push, deployment or write to the original project was performed.

## Acceptance mapping

| Criterion | Status |
| --- | --- |
| Existing D6B.1 contracts used | PASS |
| Structured script and AI Video prompt modes | PASS |
| Validated external proposals | PASS |
| Natural brief handled transparently without provider | PASS |
| Original input preserved | PASS |
| Pending assets visible and required assets blocking | PASS |
| Stale/cancelled planning results rejected | PASS |
| No automatic project mutation | PASS |
| Existing unit tests preserved | PASS |
| Browser review workflow | PASS, 2/2 |
| Real generative provider integration | NOT IMPLEMENTED by design |
| Kokoro browser prelisten | BLOCKED by offline Local AI service |

## Recommendation

**GO condicionado para D6B.3.** The next increment may orchestrate explicit
asset and narration requirements around the proposal, but it must keep
provider availability honest, preserve the local-only default and avoid
applying proposals until a separately approved transaction layer exists.

No D6B.3 work was started.
