# D6B.4 materialization workflow

## User-visible flow

1. Open the existing **Director IA** view.
2. Enter a structured script, AI Video prompt or external
   `DirectorPlanProposal` JSON.
3. Select **Planificar para revisión**.
4. Review the proposal, provenance and the D6B.3 multimedia assignments.
5. Assign compatible local assets from the existing catalog or import them
   through the existing Library action. No provider is called automatically.
6. Inspect **Vista previa de timeline editable**. This is a dry run and states
   that the current project has not changed.
7. Resolve every required resource and any blocking validation issue.
8. Review scene count, clip kinds, ranges, asset IDs, duration, warnings and
   subtitle timing basis.
9. Press **Crear proyecto editable** only when the preview is acceptable.
10. The application rebuilds the preview against the current project, creates a
    user approval bound to that plan ID, validates freshness and inserts a new
    native project through `useStudioStore.addProject`.
11. The existing editor opens the new project. The source project remains in
    the project selector and its media references are not replaced.

## State boundaries

```text
draft proposal
  -> reviewed proposal
  -> multimedia manifest
  -> materialization plan: ready | blocked
       blocked  -> resolve/review again
       ready    -> explicit user click
  -> fresh plan + approval + freshness checks
       failure  -> no store mutation
       success  -> new Project + existing editor
```

The UI does not treat a proposal as an accepted project. Planning, manifest
assignment and preview are read-only with respect to `Project` state. The
single accepted mutation is the final call to `addProject`.

## Required-resource behavior

Required resources must resolve to compatible local entries. The following are
not sufficient:

- a voice profile without a WAV;
- a remote URL;
- a provider request that has not produced a local asset;
- a silent audio asset;
- a missing or incompatible ID;
- an estimated subtitle timing claim presented as verified.

Optional unresolved resources remain visible as warnings and are omitted from
the generated scene. They do not silently become fake graphical content.

## Editing after acceptance

The generated output is an ordinary Project. It can use the existing:

- scene and element inspector;
- media timeline move, trim and split operations;
- image/video geometry and fit controls;
- subtitle editing;
- audio track controls;
- persistence and project recovery;
- PreviewCanvas and Remotion export pipeline.

D6B.4 does not flatten the result or create an AI-only playback path.

## Recovery and failure behavior

If the user edits or switches the source project after the preview, the source
fingerprint or active-project check fails and the button operation returns a
visible error. If the source disappears, the operation returns
`MATERIALIZATION_SOURCE_NOT_FOUND`. If the generated project ID already exists,
the operation returns `DUPLICATE_MATERIALIZATION`. In each case the existing
project list is left unchanged.

## Browser and local-service behavior

This workflow does not request microphone, camera or screen permissions. It
does not start recording, download models, invoke Kokoro, invoke Piper, call a
remote provider or require an internet connection. Local media must already be
available through the Studio asset lifecycle.

## Manual acceptance checklist

- [ ] Review proposal and provenance.
- [ ] Confirm required assets are local, compatible and non-silent.
- [ ] Confirm the preview shows expected scenes, clip IDs and duration.
- [ ] Confirm subtitle timing is labelled estimated unless verified.
- [ ] Confirm current project remains unchanged before approval.
- [ ] Approve once and confirm the new project opens in the existing editor.
- [ ] Edit a generated clip and save it through the normal editor workflow.
- [ ] Reopen the project and verify asset IDs/ranges remain intact.
- [ ] Run the existing render and audiovisual QA workflow before publication.
