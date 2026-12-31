# Phase D6B.4 - Validation report

## Scope and baseline

Validation is being executed in the isolated worktree:

`D:\POLIHUMANOS_IA-worktrees\studio-ai-video-mvp`

Expected branch:

`feature/studio-ai-video-mvp`

Expected HEAD:

`9368eccd69f0f08aae41ae5c7cfcc80110e5811a`

Before D6B.4 edits, an external non-destructive checkpoint was created at:

`D:\POLIHUMANOS_IA-phase6b4-baseline-d6b3-20261229`

Manifest:

`D:\POLIHUMANOS_IA-phase6b4-baseline-d6b3-20261229\phase6b4-baseline-manifest.json`

Manifest SHA-256:

`FE35C4A357BB098CB9E0756A8053EE6BC32F85455DDF5DCD274F4AE38BAF7105`

The checkpoint contained 83 pre-existing dirty paths and all 83 copied file
hashes matched during the preservation check. The original
`D:\POLIHUMANOS_IA` repository was not modified.

## Results observed during implementation

| Check | Result | Evidence |
| --- | --- | --- |
| D6B.4 adapter unit suite | PASS | `npm.cmd test -- --run src/lib/aiDirectorTimelineAdapter.test.ts` - 9/9 |
| TypeScript typecheck after adapter/UI changes | PASS | `npm.cmd run typecheck` |
| D6B.4 Chromium E2E | PASS | `npx.cmd playwright test e2e/ai-director-materialization.spec.ts --project=chromium` - 2/2 |
| Full Vitest suite | PASS | 30 test files, 144/144 tests |
| Full Chromium E2E | 23/24 PASS | One known pre-existing Kokoro offline prelisten failure; 23 other scenarios pass |
| Production build | PASS | `npm.cmd run build`; Vite production bundle generated |
| `git diff --check` | PASS | No whitespace errors |
| Remotion render | Not run in D6B.4 | This phase prepares editable project data; it does not claim a media render |
| FFprobe/audio QA | Not run in D6B.4 | Requires an accepted project with real local media and is outside this adapter increment |

## E2E evidence

`e2e/ai-director-materialization.spec.ts` verifies:

1. a ready proposal with local image/audio references presents an enabled
   approval action, leaves the persisted project count unchanged before the
   click, and creates a second editable project after the explicit click;
2. a proposal with missing required resources shows a blocked preview and a
   disabled creation button.

The accepted-project E2E uses small synthetic local metadata/data URLs only to
exercise the project transaction. It is not a physical-device capture and not
an audiovisual quality test.

## Baseline integrity after implementation

The external D6B.3 checkpoint was rehashed after the validation run. Of the 83
paths in that checkpoint, 80 remain byte-identical. The three expected
differences are:

- `src/components/DirectorMultimediaPanel.tsx`;
- `src/components/DirectorPlanningPanel.tsx`;
- `src/styles.css`.

Those are the only pre-existing files intentionally changed by D6B.4. The
new D6B.4 adapter, panel, E2E and documentation files are additional paths;
they were not present in the pre-edit checkpoint. The original project at
`D:\POLIHUMANOS_IA` remains outside the execution scope and was not changed.

## Known limitations

- No real Remotion MP4 is claimed by this phase.
- Subtitle timing remains estimated when the manifest has no verified audio
  alignment.
- No provider generation or asset import is automatic.
- Human review is still required for visual quality, audio quality and
  publication.
- The pre-existing Kokoro offline prelisten E2E limitation from D6B3 is not
  changed or hidden by D6B.4.

## Final decision

**GO condicionado para D6B.5.** D6B.4 has no new unit, build or D6B4 E2E
regression. The full Chromium suite is not completely green because the
pre-existing Kokoro local prelisten test still cannot enable its preview
button in this environment. That exception must remain visible and must not be
treated as audiovisual acceptance. D6B.5 may proceed only with its own
approval, real-media checks and an explicit decision about that unrelated
prelisten limitation.

D6B.4 itself is not a real-media acceptance phase: no Remotion render, FFprobe
run or perceptual audiovisual PASS is claimed here.
