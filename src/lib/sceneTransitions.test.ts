import { describe, expect, it } from 'vitest';
import { sceneTransitionFrame, transitionDuration } from './sceneTransitions';
import type { Scene } from '../types/project';

const makeScene = (transition: Scene['transition'], duration = 4): Scene => ({
  id: 'scene', number: 1, title: 'Prueba', setting: 'office', duration, narration: '', camera: 'wide', transition, elements: [], subtitles: [],
});

describe('scene transitions', () => {
  it('mantiene el corte sin alterar la composición', () => {
    const frame = sceneTransitionFrame(makeScene('cut'), 0, true, false, 30);
    expect(frame).toEqual({ opacity: 1 });
  });

  it('usa una duración acotada por fotogramas y media escena', () => {
    expect(transitionDuration({ ...makeScene('fade'), transitionDuration: .01 }, 30)).toBeCloseTo(1 / 30);
    expect(transitionDuration({ ...makeScene('fade', 1), transitionDuration: 3 }, 30)).toBeCloseTo(.5);
  });

  it('aplica fundido desde negro y a negro', () => {
    const fromBlack = makeScene('fade-from-black');
    const toBlack = makeScene('fade-black');
    expect(sceneTransitionFrame(fromBlack, 0, true, false).opacity).toBe(0);
    expect(sceneTransitionFrame(fromBlack, .35, true, false).opacity).toBe(1);
    expect(sceneTransitionFrame(toBlack, 0, false, true).opacity).toBe(1);
    expect(sceneTransitionFrame(toBlack, 4, false, true).opacity).toBe(0);
  });

  it('comparte transformaciones deterministas para desplazamiento y barrido', () => {
    expect(sceneTransitionFrame(makeScene('slide'), 0, false, false).transform).toContain('100');
    expect(sceneTransitionFrame(makeScene('wipe'), 0, false, false).clipPath).toContain('100');
  });
});
