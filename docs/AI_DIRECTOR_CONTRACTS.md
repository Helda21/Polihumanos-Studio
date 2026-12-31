# AI Director Contracts — Phase 6B.1

## Contract version

The runtime proposal contract is identified by:

```ts
AI_DIRECTOR_CONTRACT_VERSION = '1.0.0'
```

It is intentionally separate from the saved Studio `Project` schema. A proposal
must pass validation and explicit approval before it is converted into project
data.

## Contract groups

### Creative brief

`CreativeBrief` records title, language, topic, exact source text, source kind
(`prompt`, `structured-script` or `project-json`) and target duration. The
source text is retained; the contract does not replace it with a summary.

### Output format

`DirectorOutputFormat` records format (`vertical`, `horizontal`, `square` or
`portrait`), integer resolution, positive FPS and target duration.

### Scene and narration

`DirectorSceneProposal` contains a stable ID, sequence, setting, start/end
seconds, narration segment references and asset requirement references.

`DirectorNarrationSegment` contains a stable ID, scene reference, order, speaker
and original text. The validator requires every referenced scene and segment to
exist and to agree with each other.

### Asset requirements

`DirectorAssetRequirement` distinguishes an intention from a resolved asset:

- role: visual, audio, voice, subtitle-support or graphic;
- kind: image, video, audio, voice or graphic;
- required/optional;
- requested source: existing-local, user-import, generated-local or provider;
- status: available, pending, missing, blocked or ready;
- requested/resolved asset IDs;
- provider ID and optional MIME, duration and resolution constraints.

This does not store media bytes and does not replace `media://` persistence.

### Subtitle and transition requirements

`DirectorSubtitleRequirement` records timing mode, narration sources, maximum
two lines, style and position. `DirectorTransitionRequirement` records a scene
reference, transition type and non-negative duration.

### Provider capabilities

`ProviderCapability` is provider-independent and describes:

- deterministic, local or cloud mode;
- local, browser-permission or remote locality;
- installation and availability status;
- supported operations: script generation, scene planning, image generation,
  video generation, text-to-speech and subtitle generation;
- whether user permission is required.

The contract does not connect any provider. Kokoro remains behind the existing
Local AI Engine availability checks.

### Provenance

`GenerationProvenance` records origin (`manual`, `deterministic`, `imported` or
`ai-generated`), source, input hash, optional provider/parser and optional
timestamp/notes. The deterministic adapter records
`src/lib/scriptAudio.ts#parseStructuredScript` and
`parseStructuredScript` explicitly.

## Validation result

`DirectorValidationResult<T>` contains:

```ts
{
  ok: boolean;
  errors: DirectorValidationIssue[];
  warnings: DirectorValidationIssue[];
  value?: T;
}
```

Each issue has severity, machine-readable code, field path, user-facing message
and corrective action.

## Validation rules implemented

- Unsupported contract versions fail schema validation.
- Missing/empty required values fail schema validation.
- IDs are unique across proposal collections.
- Scene sequences are consecutive and begin at one.
- The first scene starts at zero; scenes are contiguous and non-overlapping.
- Scene ends cannot exceed output duration.
- Narration, subtitle, transition and asset references must resolve.
- Required assets that are not available/ready are blocking errors.
- Optional unavailable assets are warnings.
- Provider-backed assets require a declared provider.
- Provider capabilities must support the requested asset operation.
- Required unavailable providers are blocking errors; optional unavailable
  providers are warnings.

Validation uses `safeParse` plus pure semantic checks. It does not call the
store, persistence, browser permissions, Local AI or network services.
