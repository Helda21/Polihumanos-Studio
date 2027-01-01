# AI Director — Target Workflow and Integration Boundaries

## Product rule

AI Director is an optional authoring assistant. Manual editing remains the
complete fallback. The editable Project, not an MP4, is the source of truth.

## Target flow

```text
Natural-language prompt or structured script
        |
        v
Creative brief
        |
        v
Script + narration plan
        |
        v
Scene plan + asset requirements
        |
        +--> existing local assets / user import / approved provider
        |
        v
Reviewable DirectorPlanProposal
        |
        v
Validation + human approval
        |
        v
ProjectTransaction -> Project / scenes / elements / audio / subtitles
        |
        +--> Hybrid Editor and Timeline
        +--> PreviewCanvas / SceneSvg
        +--> Remotion snapshot and render
        |
        v
QA evidence + editable project persistence
```

## Domain boundaries

### 1. Input and creative brief

Inputs may be a natural-language prompt, a structured Director script or a
validated project JSON. The first implementation keeps the existing
`parseAIVideoPrompt()` and `parseStructuredScript()` modes. Both should emit a
common brief without pretending that deterministic parsing is an LLM.

Proposed brief fields:

```ts
type CreativeBrief = {
  title?: string;
  language: string;
  topic: string;
  audience?: string;
  duration?: number;
  format: 'vertical' | 'horizontal' | 'square';
  sourceText: string;
  sourceKind: 'prompt' | 'structured-script' | 'project-json';
};
```

The brief is an intermediate value, not a persisted project. Its source text
must remain intact.

### 2. Script and narration plan

The planner produces ordered scenes, narration segments, desired voice
capability and subtitle timing strategy. A requested voice is a requirement,
not proof that a model is installed. If a local provider is unavailable, the
plan remains reviewable with a blocking render warning.

Measured audio durations take priority over character-count estimates. Phrase
fallback remains valid when word alignment is unavailable; text must never be
truncated to fit a visual layout.

### 3. Asset requirements and lifecycle

Each visual/audio requirement must declare:

- stable logical ID;
- role (`visual`, `audio`, `voice`, `subtitle-support`, `graphic`);
- optional/required status;
- local existing asset, user-import, generated-local or provider source;
- expected MIME/dimensions/duration where known;
- provenance and licensing/disclosure metadata;
- current state: `available`, `pending`, `missing`, `blocked`, `ready`.

Existing `MediaAsset`, `AudioAsset`, `ImportedAsset` and `media://` storage
remain the physical storage boundary. The requirement is not itself a media
byte or a remote URL. A missing optional visual can become an editable
placeholder; missing required narration blocks render-ready state.

### 4. Reviewable proposal

The proposal is the boundary between automation and project mutation:

```ts
type DirectorPlanProposal = {
  schemaVersion: number;
  id: string;
  source: { kind: string; textHash: string };
  provider: { id: string; mode: 'deterministic' | 'local' | 'cloud'; model?: string };
  brief: CreativeBrief;
  scenes: DirectorSceneProposal[];
  assetRequirements: AssetRequirement[];
  warnings: DirectorWarning[];
  provenance: ProvenanceRecord[];
};
```

This is a future domain contract, not the current `Project` schema. It must be
validated before application and must not contain API keys or large private
media bytes.

### 5. Human approval and transaction

The user can inspect the brief, scenes, assets, warnings, voice capability,
canvas and duration before applying. Applying the proposal should:

1. validate all required fields, asset references and time ranges;
2. resolve or explicitly mark resources;
3. create ordinary Project data;
4. preserve unrelated existing content unless replacement is approved;
5. apply one history transaction;
6. persist the accepted project asynchronously;
7. leave the pre-application project unchanged on blocking validation error.

The deterministic parser remains directly executable without the approval
layer for the current local workflow, but the final project mutation should use
the same adapter and validation rules.

## Mapping to current modules

| Target stage | Current module(s) | Required 6B work |
| --- | --- | --- |
| Prompt/brief | `AIVideoStudio.tsx`, `aiVideoPlan.ts` | Wrap current outputs in a shared contract; keep parser mode. |
| Structured script | `DirectorView.tsx`, `scriptAudio.ts` | Adapt `Scene[]` plan to common proposal without replacing parser. |
| Scene planning | `buildAIVideoProject()`, `sceneFromStructured()` | Keep scene/keyframe helpers; add validation and provenance around them. |
| Asset requirements | `types/project.ts`, `mediaStorage.ts` | Add a separate proposal-level requirement model first; avoid premature saved schema changes. |
| Narration | `localAi.ts`, `ttsNaturalness.ts`, `AudioAsset`, `AudioTrack` | Declare provider status and measured-duration strategy. |
| Timeline | `useStudioStore.ts`, `Timeline.tsx`, `mediaTimeline.ts` | Apply ordinary existing elements/tracks; do not create a second timeline. |
| Preview | `PreviewCanvas.tsx`, `SceneSvg.tsx` | Read accepted Project only. |
| Render | `ai-video-export-server.mjs`, `render-project.mjs`, Remotion | Render an immutable accepted-project snapshot. |
| Persistence | `projectPersistence.ts`, `mediaStorage.ts` | Save project and media manifest; proposal provenance is optional metadata. |
| QA | `verify-media.mjs`, `verify-audio.mjs`, E2E | Add proposal/asset and semantic audiovisual gates incrementally. |

## Provider-independent capability model

The future adapter should expose capabilities, not hard-code a provider in plan
logic:

```ts
type ProviderCapability = {
  id: string;
  locality: 'local' | 'browser-permission' | 'remote';
  installed: boolean;
  supports: Array<'script' | 'tts' | 'image' | 'alignment'>;
  requiresPermission: boolean;
  status: 'available' | 'offline' | 'not-installed' | 'blocked';
};
```

The current Local AI Engine is loopback-only at `127.0.0.1:8765`. Camera,
microphone and screen capture are separate browser-permission workflows and
must not be requested by AI-only generation. Cloud providers remain optional
and require an explicit future product/security decision.

## Error recovery

| Failure | Required behavior |
| --- | --- |
| Parser cannot interpret prompt | Keep source text, show validation message, do not mutate project. |
| Missing optional image/graphic | Keep editable placeholder and warning. |
| Missing required voice/audio | Keep proposal reviewable but block render-ready. |
| Local AI offline | Keep deterministic plan available; disable real TTS; state capability. |
| One generation job fails | Preserve queue/error evidence; do not apply partial final transaction. |
| Invalid range/asset reference | Reject transaction atomically. |
| User rejects proposal | No project mutation. |
| Persistence failure | Keep in-memory project, surface save error and do not claim durable recovery. |
| Render failure | Preserve editable project and render log; never replace source assets. |

## Backward compatibility

Existing schema `0.4.0` projects must load unchanged. Proposal fields should
remain outside the saved Project until their persistence semantics are tested.
If provenance becomes a saved project field, add a new optional schema field,
migration, documentation update and legacy fixture tests. Existing `media://`
references, scene IDs, element IDs, audio tracks, subtitle cues and source
ranges must remain stable.

## Acceptance for the target workflow

The workflow is ready for production use only when:

- deterministic prompt and structured-script modes both create reviewable
  proposals;
- accepted proposals become editable Project data;
- rejected/invalid proposals do not mutate the project;
- manual editing can modify AI-created scenes, clips and subtitles;
- assets retain stable references and missing resources are explicit;
- preview and Remotion read the same accepted snapshot;
- save/reopen retains the editable project;
- real media QA distinguishes automated evidence from human review;
- no AI provider or physical-device permission is required for manual mode.

These are target criteria; they are not all current capabilities.
