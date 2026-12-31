import type { Scene } from '../types/project';

export interface SceneTransitionFrame {
  opacity: number;
  transform?: string;
  clipPath?: string;
}

const clamp = (value: number, minimum: number, maximum: number) => Math.max(minimum, Math.min(maximum, value));

export function transitionDuration(scene: Scene, fps = 30): number {
  const frame = 1 / Math.max(1, fps);
  const requested = Number.isFinite(scene.transitionDuration) && (scene.transitionDuration ?? 0) > 0 ? scene.transitionDuration as number : .35;
  return clamp(requested, frame, Math.max(frame, Math.min(5, scene.duration / 2)));
}

const progressAt = (time: number, duration: number) => clamp(time / Math.max(.001, duration), 0, 1);

/** Deterministic transition state shared by the editor preview and Remotion. */
export function sceneTransitionFrame(scene: Scene, localTime: number, isOpening: boolean, isClosing: boolean, fps = 30): SceneTransitionFrame {
  const mode = scene.transition ?? 'cut';
  const entersFromBlack = isOpening || mode !== 'cut';
  if (mode === 'cut') return { opacity: 1 };
  const duration = transitionDuration(scene, fps);
  const enter = progressAt(localTime, duration);
  const exit = progressAt(scene.duration - localTime, duration);
  const fadesIn = mode !== 'fade-black' && entersFromBlack;
  const fadesOut = mode === 'fade-black' || (mode === 'fade' && isClosing);
  const opacity = clamp(Math.min(fadesIn ? enter : 1, fadesOut ? exit : 1), 0, 1);
  if (mode === 'slide') return { opacity, transform: `translate(${(1 - enter) * 100} 0)` };
  if (mode === 'wipe') return { opacity, clipPath: `inset(0 ${(1 - enter) * 100}% 0 0)` };
  return { opacity };
}
