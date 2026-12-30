import { describe, expect, it } from 'vitest';
import { Hints } from './hints';

const NOTHING = { continue: false, walk: false, interact: false, menu: false, map: false };

describe('tutorials', () => {
  it('RF54: appear one at a time, only when the player can do the action', () => {
    const hints = new Hints();
    hints.add('ui_walk', 'walk');
    hints.add('ui_interact', 'interact');

    expect(hints.current(NOTHING)).toBeUndefined();
    expect(hints.current({ ...NOTHING, walk: true, interact: true })).toBe('ui_walk');

    hints.done('walk');
    expect(hints.current({ ...NOTHING, walk: true })).toBeUndefined();
    expect(hints.current({ ...NOTHING, walk: true, interact: true })).toBe('ui_interact');

    hints.done('interact');
    expect(hints.current({ ...NOTHING, walk: true, interact: true })).toBeUndefined();
  });

  it('RF54: what was already learned is not taught again in another scene', () => {
    const hints = new Hints();
    hints.done('interact');
    hints.add('ui_walk', 'walk');
    hints.done('walk');
    hints.add('ui_walk', 'walk');
    hints.add('ui_interact', 'interact');

    expect(hints.current({ ...NOTHING, walk: true, interact: true })).toBe('ui_interact');
  });

  it('RF142: the one of the menu disappears by itself, and leaves room for the others', () => {
    const hints = new Hints();
    hints.add('ui_menu', 'menu');

    expect(hints.current(NOTHING, 60_000)).toBeUndefined();
    expect(hints.current({ ...NOTHING, menu: true }, 5000)).toBe('ui_menu');
    hints.current({ ...NOTHING, menu: true }, 5000);
    expect(hints.current({ ...NOTHING, menu: true }, 16)).toBeUndefined();

    hints.add('ui_map', 'map');
    expect(hints.current({ ...NOTHING, map: true }, 5000)).toBe('ui_map');
    hints.current({ ...NOTHING, map: true }, 5000);
    expect(hints.current({ ...NOTHING, map: true }, 16)).toBeUndefined();
  });
});
