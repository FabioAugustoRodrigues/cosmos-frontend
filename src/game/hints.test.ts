import { describe, expect, it } from 'vitest';
import { Hints } from './hints';

const NOTHING = { continue: false, walk: false, interact: false };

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
});
