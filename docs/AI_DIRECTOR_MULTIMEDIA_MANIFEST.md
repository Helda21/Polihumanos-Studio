# AI Director — Multimedia Manifest v1.0.0

## Role

`DirectorMultimediaManifest` is a versioned, read-only orchestration artifact for a proposal. It is separate from `Project`, `Scene`, `TimelineElement`, `AudioTrack`, and persisted Studio state. It can therefore be reviewed, discarded, retried, or replaced without changing an edited project.

## Top-level structure

```text
manifestVersion
proposalId
generatedAt
scenes[]
requirements[]
resources[]
narration
subtitles
providers[]
provenance[]
unresolvedDependencies[]
errors[]
warnings[]
```

`requirements` and `scenes` preserve the source proposal. `resources` contains one assignment record per requirement. `narration` and `subtitles` contain audio and timing readiness without pretending that processing has happened.

## Resource record

Each resource has a stable ID derived from the requirement, `requirementId` and optional `sceneId`, lifecycle status, resolution strategy, optional assigned asset/profile IDs, metadata without bytes, provenance and an error when applicable.

The manifest validator enforces one assignment per requirement, valid references, stable assignment for `ready`, and explicit unresolved states for required resources. Duplicate jobs are rejected by the idempotent provider preparation function.

## Compatibility and migration

The D6B.3 manifest does not change the `Project` schema and is not stored in `localStorage`. Existing D6B.1/D6B.2 proposal contracts remain version `1.0.0`; the new `sceneId` and `resolutionStrategy` fields on asset requirements are optional for backward compatibility. New asset roles are additive.

Projects continue to use `media://` storage and the existing `mediaStorage`/`projectPersistence` functions. A future persisted manifest should add a separate versioned field and migration only after review; this phase intentionally keeps it in proposal-review state.

## Provenance rule

The manifest records where a reference came from (`existing-local`, `manual-import`, `provider-request`, `voice-profile`, or `unresolved`) and never treats a plan, profile, placeholder or metadata record as a media file. Real audio readiness still requires a non-silent `AudioAsset` produced by the existing guarded pipeline.
