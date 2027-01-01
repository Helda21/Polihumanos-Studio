# Advanced Video Editor Enhancement

## Scope

Implemented in the isolated worktree D:\POLIHUMANOS_IA-worktrees\advanced-video-editor, branch feature/advanced-video-editor, at base commit 9368eccd69f0f08aae41ae5c7cfcc80110e5811a.

This change extends the existing Hybrid Editor. It does not create another editor, project store, renderer, or project schema.

## Implemented

- Timeline selection supports additive multi-selection with Shift, Ctrl, or Cmd.
- Moving a selected group applies one shared delta, so relative gaps remain stable. Locked clips do not move. The group is clamped as a unit to scene boundaries.
- Magnetic snapping is frame-aligned and can target scene boundaries, the playhead, and other clip edges. The tolerance is derived from timeline display scale; trim and move share the snap rules.
- Audio clips are displayed in separate rows backed by the existing Project.audioTracks array. Track order is editable, mute remains available, and reordering is preserved by existing project history.
- The Inspector exposes easing selection for an existing keyframe: Linear, Ease in, Ease out, and Ease in-out. Existing keyframe persistence and deterministic frame evaluation are reused.
- Timeline items expose a stable DOM data attribute for focused E2E assertions.

## Architecture reuse

- Timeline interactions: src/components/Timeline.tsx
- Existing clip duration and frame helpers: src/lib/mediaTimeline.ts
- New snap and group-move calculation: src/lib/timelineSnapping.ts
- Keyframe UI: src/components/Inspector.tsx
- Store history and audio track ordering: src/store/useStudioStore.ts
- Frame-driven animation: src/lib/keyframes.ts
- Preview: src/components/SceneSvg.tsx and src/components/PreviewCanvas.tsx
- Render: src/video/PolihumanosComposition.tsx and the existing scripts/render-project.mjs

No dependency was added. No Project fields changed, so src/lib/projectSchema.ts and docs/PROJECT_SCHEMA.md did not require schema edits.

## Known limits

- The project still uses the existing scene-element timeline model. It does not introduce a general TimelineTrack[] model, ripple editing, or a multi-track visual compositing model.
- Audio rows represent independent existing audio clips; this is not a new general-purpose track engine.
- Magnetic guides use visible timeline edges, scene edges, and the playhead. There is no new configurable snapping-profile UI.
- Human acceptance of exported audiovisual quality remains pending.

## How to try the sample

1. Start the isolated frontend from this worktree with npm.cmd run dev -- --host 127.0.0.1 --port 5188 --strictPort.
2. Open http://127.0.0.1:5188.
3. Open Editor audiovisual, then choose Importar JSON.
4. Select output/advanced-video-editor-pilot/advanced-video-editor-pilot.project.json.
5. The project contains four editable scenes, SVG character/object layers, four separate narration clips and four phrase captions.
6. Select several timeline items with Shift and drag a selected item to move the group. Toggle the magnet control to switch snapping. Select a keyframe in the Inspector to choose easing.

The generated WAV files are beside the project JSON. The JSON embeds their data so the project can be transferred without relying on temporary blob URLs.
