# AI Director Review Workflow — D6B.2

The existing Director IA route now includes the planning panel mounted by
`src/components/StudioApp.tsx` and implemented in
`src/components/DirectorPlanningPanel.tsx`.

## User flow

1. Open `Director IA` from the Studio navigation.
2. Select one of the four supported input modes.
3. Enter or import the source. Structured-script mode can use the existing
   Director script workflow; external proposals can be loaded from JSON.
4. Set language, title, topic, format, target duration, narrative format and
   optional visual direction.
5. Select **Planificar para revisión**.
6. Inspect the proposal status, output dimensions/FPS, preserved source,
   scenes, timing, camera plan, visual direction, asset states and provenance.
7. Correct the input or choose **Revisar otra entrada** when needed.

## Review states

- `Listo para planificar`
- `Editando entrada`
- `Planificando`
- `Esperando proveedor`
- `Esperando revisión humana`
- `Validación fallida`
- `Cancelado`

## Important boundary

The panel does not contain an **Aplicar al proyecto** action. A successful
proposal is only a review artifact in D6B.2. It cannot overwrite scenes,
assets, timeline clips, subtitles, audio or persisted state. This prevents an
unreviewed AI result from changing production data and leaves the future
transaction layer for the next approved increment.

The legacy structured Director action remains available separately for the
existing workflow; the new proposal panel does not route through that action.

## Human-readable unresolved requirements

Required assets in `pending`, `missing` or `blocked` states are shown as
validation errors. Optional unresolved assets are shown as warnings. A brief
without a generative provider is kept verbatim and states that the user must
provide structured content or wait for an approved provider adapter.

## Browser and local-service safety

The planning panel does not request camera, microphone or screen permissions.
It does not require Kokoro, does not download models and does not make network
requests. The existing real-voice queue remains governed by its existing Local
AI Engine online check.
