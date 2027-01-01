# AI Video Studio export validation — D6B.10

## Evidence directory

All outputs are under:

`output/phase6b10-ai-video-export-20261230/`

The directory contains the two accepted MP4 files, UI response records,
FFprobe JSON, full-decode logs, decoded WAV files, audio metrics, preview
screenshots and representative exported frames. The complete evidence
manifest is:

`output/phase6b10-ai-video-export-20261230/sha256-manifest.json`

Manifest SHA-256:

`2D16D930E387DEC3C1E10DE6861B95C25FD65F3583480B8164EE1572C2A78E79`

Important artifact hashes:

```text
spanish-vertical-utf8.mp4
F9C07739B3CF946F4B14203EF17D6E77847489E451F7AF1991BB8BF8D411503C

english-landscape.mp4
3AC125BD24A82546270F0DFA37F2FED2757C972840957685D70793EB2D05F751
```

## Stream and decode checks

`spanish-vertical-utf8.ffprobe.json` reports:

- MP4 container.
- H.264 video, 1080×1920, 30 fps.
- AAC audio, 48 kHz, stereo.
- 5.568 seconds of container duration.

`english-landscape.ffprobe.json` reports:

- MP4 container.
- H.264 video, 1920×1080, 30 fps.
- AAC audio, 48 kHz, stereo.
- 5.653 seconds of container duration.

`decode-summary.json` records full video decode and full audio decode exit
code 0 for both artifacts. Audio was decoded to PCM and measured in
`audio-metrics.json`; neither file is silent and neither has a sample at or
above the 0.999 clipping threshold.

## Visual checks

Frames were extracted at the start, middle and end of both exports. The
representative middle frames show:

- Poli remains visible.
- The scene artwork is present.
- The subtitle cue is visible and readable.
- The Spanish accepted artifact retains `participación` with its accent.

The browser preview screenshots are retained alongside the exported frames.
This is technical preview/render evidence; final editorial and perceptual
approval remains with the user.

## Startup and shutdown

Use two terminals from the isolated worktree and wait for the health endpoint
before starting Studio:

Terminal 1 — Local AI Engine:

```powershell
Set-Location D:\POLIHUMANOS_IA-worktrees\studio-ai-video-mvp
npm.cmd run ai:service
```

Check readiness:

```powershell
Invoke-WebRequest -UseBasicParsing http://127.0.0.1:8765/health
Invoke-WebRequest -UseBasicParsing http://127.0.0.1:8765/providers
```

Terminal 2 — Studio, export server and Vite:

```powershell
Set-Location D:\POLIHUMANOS_IA-worktrees\studio-ai-video-mvp
npm.cmd run studio
```

`studio.mjs` detects the already healthy AI Engine and starts only the local
export server on 8787 and Vite on 5173. Open:

`http://127.0.0.1:5173/`

Stop with `Ctrl+C` in the Studio terminal first, then in the AI Engine
terminal. Do not start a second AI Engine while 8765 is already healthy.

## English limitation

The current AI Video Studio exposes Spanish Kokoro profiles and the existing
local API invokes Kokoro with `lang="es"`. The landscape export is therefore
a real technical render of an English script, not evidence of native English
phonetics. Addressing that limitation requires a separately authorized
contract/model change and was intentionally not done in D6B.10.
