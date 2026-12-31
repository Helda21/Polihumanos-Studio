# AI Director — Narration and Subtitle Orchestration

## Narration contract

Every proposal narration segment remains linked by `narrationId` and `sceneId`. The orchestration manifest preserves exact speaker and text, proposal language, requested duration as a deterministic estimate only, optional voice profile and real audio asset IDs, lifecycle and provenance, and whether alignment was verified.

Selecting a `VoiceProfile` is only a configuration reference. It produces `awaiting-provider` and never fabricates a WAV, duration, waveform, or alignment. A real generated/imported `AudioAsset` must be assigned before the narration can claim ready audio.

The current Local AI contract remains the existing one in `src/lib/localAi.ts` and `DirectorView.tsx`. D6B.3 does not bypass its online check, Kokoro guard, silence verification, cancellation, or sequential queue.

## Timing semantics

The manifest uses one of three declared timing bases:

- `estimated`: phrase duration is a planning estimate; no audio evidence exists.
- `imported`: timing comes from imported metadata or an existing alignment artifact.
- `verified`: timing was checked against the actual audio and may be used as an acceptance claim.

D6B.3 creates only `estimated` timing and sets `alignmentVerified: false`. The UI states this directly. It does not distribute words uniformly and it does not claim word-level synchronization.

## Subtitle contract

The manifest copies the proposal subtitle requirement and preserves narration source IDs, phrase/word-alignment/manual mode, maximum two lines, style and safe position, timing basis and verification flag.

The subtitle validator rejects missing narration references and rejects `verified` timing when `verifiedAgainstAudio` is false. Actual cue creation, audio alignment, line measurement and burn-in remain in the existing subtitle/render workflow; D6B.3 only records readiness and provenance.

## Provider and offline behavior

Offline or unavailable providers are visible as `awaiting-provider` or unresolved. The panel explains the next explicit action. No network request, model download, browser permission request, or paid service is initiated by this phase.
