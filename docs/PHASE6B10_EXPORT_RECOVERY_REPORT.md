# Phase D6B.10 — AI Video Studio export recovery

Date: 2026-12-30

Worktree: `D:\POLIHUMANOS_IA-worktrees\studio-ai-video-mvp`

Branch: `feature/studio-ai-video-mvp`

HEAD: `9368eccd69f0f08aae41ae5c7cfcc80110e5811a`

## Scope and protection

The worktree had 128 pre-existing modified or untracked paths. The protected
original project had 39 paths and remained on its original branch and HEAD.
No package, lockfile, model, dependency or original-project file was changed.

External pre-change checkpoint:

- Path: `D:\POLIHUMANOS_IA-phase6b10-baseline-20261230-220253`
- Manifest: `integrity-manifest.json`
- SHA-256: `848FB47ADAB811B7D609CA17C755AFF87F11296CAA6FF994F5016EDFE004FA46`

## Root cause

AI Video Studio calls `POST http://127.0.0.1:8787/render`. The export server
started the renderer with:

```text
node scripts/render-project.mjs snapshot.json output.mp4
```

The existing package script already showed the required runtime contract:

```text
node --import tsx/esm scripts/render-project.mjs
```

Without the loader, Node failed before Remotion could start:

```text
ERR_MODULE_NOT_FOUND: Cannot find module
.../src/lib/mediaTimeline
imported from .../src/lib/projectRenderReadiness.ts
```

The failure was reproduced in the D6B.9 interface export and confirmed during
the D6B.10 source and package-script comparison. It was not a media, model,
Remotion, or FFmpeg failure.

## Minimal correction

Files in the correction scope:

- `scripts/ai-video-export-server.mjs`
  - Imports the shared command builder.
  - Starts the child as `node --import tsx/esm <render-project> <snapshot> <output>`.
  - Keeps the existing cwd, non-shell Windows spawn, stderr propagation and
    output-file checks.
- `scripts/ai-video-export-command.mjs`
  - Pure helper for the Node argument contract.
- `scripts/ai-video-export-command.test.mjs`
  - Regression test for loader ordering and Windows paths containing spaces.

`render-project.mjs`, the Remotion composition, the project schema, persistence,
dependencies and lockfiles were not changed.

## Actual interface validation

The browser workflow was executed through AI Video Studio:

1. Open AI Video Studio.
2. Select Manual mode and the target aspect ratio.
3. Enter the script.
4. Click `Generar video V3.1 editable`.
5. Click `Exportar MP4 con Remotion`.
6. Receive HTTP 200 from the export server and download the returned MP4.

The accepted Spanish artifact uses Unicode-safe input so the accent is
preserved. The first diagnostic Spanish sample is retained separately and is
not used as the accepted artifact.

| Case | Artifact | Size | Duration | Video | Audio | SHA-256 |
| --- | --- | ---: | ---: | --- | --- | --- |
| Spanish vertical | `spanish-vertical-utf8.mp4` | 1,935,621 B | 5.568 s | H.264, 1080×1920, 30 fps | AAC, 48 kHz, stereo | `F9C07739B3CF946F4B14203EF17D6E77847489E451F7AF1991BB8BF8D411503C` |
| English script landscape | `english-landscape.mp4` | 1,198,649 B | 5.653 s | H.264, 1920×1080, 30 fps | AAC, 48 kHz, stereo | `3AC125BD24A82546270F0DFA37F2FED2757C972840957685D70793EB2D05F751` |

Both HTTP render responses returned `renderer: Remotion` and status 200. The
video and audio streams were decoded to completion with the local Remotion
FFmpeg binary; both decode exit codes were zero. Representative start, middle
and end frames were extracted. The middle frames show Poli, the scene artwork
and the subtitle cue in the exported MP4.

## Audio verification

The audio streams were decoded to PCM WAV and measured independently:

| Artifact | RMS | Peak | Non-silent samples above -60 dB | Samples >= 0.999 | Silent |
| --- | ---: | ---: | ---: | ---: | --- |
| Spanish vertical | -28.17 dB | -12.20 dB | 82.88% | 0 | No |
| English landscape | -27.87 dB | -9.44 dB | 81.02% | 0 | No |

These are objective signal checks, not a subjective approval of voice
naturalness or pronunciation.

## Regression results

| Check | Result |
| --- | --- |
| Focused Remotion invocation test | 1/1 PASS |
| Vitest | 158/158 PASS, 34 files |
| Typecheck | PASS |
| Production build | PASS |
| Chromium E2E with Kokoro online | 28/28 PASS |
| Actual vertical UI export | PASS, MP4 verified |
| Actual landscape UI export | PASS, MP4 verified |
| FFprobe | PASS for both MP4 files |
| Full video and audio decode | PASS for both MP4 files |
| `git diff --check` | PASS; only pre-existing LF/CRLF warnings |

## Integrity delta

Final isolated worktree status: 130 paths. Compared with the D6B.10
checkpoint, the only existing path whose bytes changed is the authorized
`scripts/ai-video-export-server.mjs`. The only new paths are the helper and
its focused test. The original project remains at 39 paths with zero hash
discrepancies against its checkpoint.

No commit, merge, reset, stash, clean, push or deployment was performed.

## Limitations and decision

The current local AI API and AI Video Studio path call Kokoro with
`lang="es"` and expose Spanish voice profiles. The English landscape case
proves that the existing workflow can render an English script with a real
non-silent voice, but it does not prove native English phonetics. No phonetic
engine or model was installed or changed.

Technical D6B.10 export readiness: **PASS**.

Human audiovisual and publication approval: **PENDING**.

Phase 7: **not started**.
