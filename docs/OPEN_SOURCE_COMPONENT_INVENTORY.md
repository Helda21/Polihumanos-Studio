# Open-Source Video Editor Component Inventory

## Inspection boundary

Five repositories were shallow-cloned to D:\POLIHUMANOS_OPEN_SOURCE_REFERENCES. Their Git worktrees are clean. The source was inspected read-only; no repository code was executed or copied into Polihumanos Studio.

Repository commits, branches, license-file SHA-256 values, and local paths are recorded in D:\POLIHUMANOS_OPEN_SOURCE_REFERENCES\reference-inspection-manifest-20261231.json.

## Reference repositories

| Project | License and status | Inspected paths | Compatibility and disposition |
|---|---|---|---|
| OpenCut editor rewrite | MIT. README describes an architecture rewrite in progress. | apps/desktop/src/panels/timeline.rs, README.md, LICENSE | Useful as an architecture direction for a shared editor core and future headless workflows. Its Rust/GPUI desktop timeline is not a React component for direct embedding. No code reused. |
| OpenCut classic | MIT. Its README states the repository is archived and no longer maintained. | apps/web/src/timeline/snapping/resolve.ts, apps/web/src/timeline/snapping/build.ts, apps/web/src/timeline/update-pipeline.ts, apps/web/src/timeline/tracks.ts, docs/keyframes.md, README.md, LICENSE | The nearest conceptual reference for edge snapping and normalized timeline updates. Polihumanos has an independent frame-grid snapping helper in src/lib/timelineSnapping.ts; no source was copied. |
| react-timeline-editor | MIT. React peer dependency is >=18; the package contains a separate timeline engine and item/action model. | packages/timeline/src/index.tsx, packages/timeline/package.json, packages/engine, README.md, LICENSE | Could be evaluated later for a prototype, but it does not provide Polihumanos asset persistence, Project/Scene semantics, preview parity, or Remotion rendering. The application uses React 19 and its own domain model; adding it now would duplicate interaction infrastructure. Not installed. |
| Kdenlive | GPL-3.0. Native Qt/C++ editor using MLT. | src/timeline2/model/timelinemodel.cpp, src/timeline2/view/qml/Timeline.qml, tests/keyframetest.cpp, timeline test datasets, COPYING | Valuable behavior and test reference for track ordering, clip identity, and timeline editing. Native model and GPL licensing are unsuitable for source-level reuse here. No code or assets copied. |
| Shotcut | GPL-3.0. Native Qt/C++ editor using MLT. | src/docks/timelinedock.cpp, src/api/apitimeline.cpp, keyframe and transition tests, COPYING | Useful behavior reference for timeline API boundaries, transitions, and keyframe verification. Native MLT integration is not compatible with the current Remotion pipeline. No code or assets copied. |

## Classification of selected components

| Component or pattern | Classification | Polihumanos treatment |
|---|---|---|
| Frame-aligned magnetic snapping and nearest guide choice | Adapted independently | src/lib/timelineSnapping.ts plus unit tests. |
| Group movement with shared delta and boundary clamping | Implemented in existing timeline | Timeline.tsx calls the new pure move planner. |
| Per-clip audio lanes and ordering | Existing data model, UI extended | Uses Project.audioTracks and store history; no new Project schema. |
| Keyframe interpolation selection | Existing keyframe model, Inspector extended | Easing values are the existing Keyframe.easing union. |
| Ripple editing, nested sequences, general video/audio track graph | Requires new architecture | Not introduced in this increment. |
| GPL code/assets from Kdenlive or Shotcut | Not recommended | No copying or adaptation. |
| New OpenCut Rust core or second timeline framework | Not recommended for this increment | Would add an independent editor engine and a second domain model. |

## Attribution

Only the reference repositories are listed here; their implementation code and assets are not part of this worktree. Any future code reuse requires an explicit license and dependency review, source-level attribution where required, and compatibility review against the project's distribution model.

- OpenCut editor: https://github.com/OpenCut-app/editor
- OpenCut classic: https://github.com/OpenCut-app/opencut-classic
- React timeline editor: https://github.com/xzdarcy/react-timeline-editor
- Kdenlive: https://github.com/KDE/kdenlive
- Shotcut: https://github.com/mltframework/shotcut
