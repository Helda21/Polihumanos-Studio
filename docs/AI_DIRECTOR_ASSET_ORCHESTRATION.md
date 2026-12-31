# AI Director — Multimedia Asset Orchestration

## Purpose

D6B.3 adds a provider-independent orchestration layer between a validated `DirectorPlanProposal` and the local resources already managed by Polihumanos Studio. It does not generate media, import files, create project scenes, alter the timeline, or invoke a provider.

The implementation is in `src/lib/aiDirectorAssetOrchestration.ts`. It is a pure module: the same proposal and catalog produce the same assignments when the manifest timestamp is supplied explicitly.

## Existing systems reused

| Existing capability | Reused by D6B.3 | Notes |
| --- | --- | --- |
| `Project.assets` | Yes | Imported images and illustrations are cataloged by stable `id`. Bytes stay outside the manifest. |
| `Project.mediaAssets` | Yes | Video, image, and media-vault metadata are exposed without resolving a new blob. |
| `Project.audioAssets` | Yes | Voice, music, ambience, and effects are cataloged; `silent` voice assets are rejected. |
| `Project.voiceProfiles` | Yes | Profiles are selectable as references, but a profile is never treated as generated audio. |
| `EditorMediaLibrary` | Indirectly | The panel opens the existing Library view for explicit import. |
| `useStudioStore` | Read-only | The panel reads the current project and uses existing navigation/notices only. |
| Local AI / Kokoro | Guarded | No call is made. A selected profile remains `awaiting-provider` until a real WAV is assigned. |

## Catalog

`buildDirectorAssetCatalog(project)` creates lightweight entries with stable ID, name, kind, source, status, MIME, dimensions, duration, size and SHA-256 when already known, plus voice language/profile/provider metadata and a silence marker for audio assets.

It intentionally omits `dataUrl`, `storageKey` bytes and blobs. The catalog is a view of existing project metadata, not a second media library.

Compatibility checks cover kind, availability, expected MIME, minimum duration, minimum resolution and silent voice rejection. The check is explicit and returns reasons; it never substitutes a different resource silently.

## Resolution strategies

| Strategy | Meaning | Current action |
| --- | --- | --- |
| `reuse-existing` | A compatible resource already exists locally. | Mark assignment `ready` and store provenance. |
| `manual-import` | The proposal requires an explicit user import. | Mark `awaiting-assignment`; open existing Library on request. |
| `reference-compatible` | A compatible profile/reference was selected. | Preserve the reference; actual media remains pending. |
| `request-provider` | A provider could create the resource later. | Mark `awaiting-provider`; no provider request is sent. |
| `unresolved` | No safe assignment exists. | Keep the requirement visible and actionable. |

## Lifecycle

The module validates transitions among `pending`, `awaiting-assignment`, `awaiting-provider`, `queued`, `processing`, `ready`, `failed`, and `cancelled`. Invalid transitions return a warning and leave the input unchanged.

`requestProviderAssignment` is deliberately idempotent. It does not enqueue a remote or Local AI job. Repeating it while a request is already awaiting a provider, queued, or processing returns the existing state and a no-duplicate warning.

Assignments, removals, provider preparation, cancellation and retry all clone the manifest. No operation mutates the `Project` or the proposal.

## UI boundary

`src/components/DirectorMultimediaPanel.tsx` is mounted inside the existing proposal review in `DirectorPlanningPanel.tsx`.

The panel can group requirements by scene, show assigned/missing/pending/provider states, select compatible local resources or voice profiles, open the existing Library import flow, inspect narration and subtitle readiness, and show that subtitle timing is estimated until verified against real audio.

It cannot apply the proposal, write `Project`, create timeline clips, delete original media, start recording, call AI, or render.
