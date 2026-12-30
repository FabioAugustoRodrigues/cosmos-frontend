import { describe, expect, it } from 'vitest';
import { Guide, wayTo } from './guide';

const FRAME = 100;

/** Plays for some seconds, with the distance to the goal at each moment. */
function play(guide: Guide, seconds: number, distanceAt: (second: number) => number, goal = 'a') {
  for (let time = 0; time < seconds * 1000; time += FRAME) {
    guide.update(goal, distanceAt(time / 1000), FRAME);
  }
}

describe('guide', () => {
  it('RN154: the way to a new goal is strong, and then gets weaker, so that the player explores', () => {
    const guide = new Guide();
    play(guide, 3, () => 900);
    expect(guide.isStrong).toBe(true);
    play(guide, 5, () => 900);
    expect(guide.isStrong).toBe(false);
    play(guide, 1, () => 500, 'b');
    expect(guide.isStrong).toBe(true);
  });

  it('RN154: is strong again when the player does not get closer for some time', () => {
    const guide = new Guide();
    play(guide, 18, () => 900);
    expect(guide.isLost).toBe(false);
    play(guide, 5, () => 900);
    expect(guide.isLost).toBe(true);
    expect(guide.isStrong).toBe(true);
  });

  it('RN154: gets weaker again when the player is on the way', () => {
    const guide = new Guide();
    play(guide, 25, () => 900);
    play(guide, 1, () => 860);
    expect(guide.isLost).toBe(true);
    play(guide, 1, () => 830);
    expect(guide.isLost).toBe(false);
  });

  it('RN154: stays weak while the player walks to the goal', () => {
    const guide = new Guide();
    play(guide, 60, (second) => 3000 - second * 40);
    expect(guide.isLost).toBe(false);
  });

  it('RN154: who talks or looks at things is not lost', () => {
    const guide = new Guide();
    for (let i = 0; i < 4; i++) {
      play(guide, 15, () => 900);
      guide.explores();
    }
    expect(guide.isLost).toBe(false);
  });

  it('RN158: the way is strong for a moment after the map closes', () => {
    const guide = new Guide();
    guide.remind();
    expect(guide.isStrong).toBe(false);
    play(guide, 8, () => 900);
    guide.remind();
    expect(guide.isStrong).toBe(true);
    play(guide, 5, () => 900);
    expect(guide.isStrong).toBe(false);
  });

  it('RN154: starts again in another room', () => {
    const guide = new Guide();
    play(guide, 25, () => 900);
    guide.forget();
    expect(guide.isStrong).toBe(false);
    play(guide, 1, () => 900);
    expect(guide.isStrong).toBe(true);
    expect(guide.isLost).toBe(false);
  });
});

describe('way to the goal', () => {
  const view = { x: 1000, y: 100, width: 640, height: 320 };
  const middle = { x: 1320, y: 260 };

  it('RF146: is at the edge of the screen, on the side of the goal', () => {
    expect(wayTo({ x: 2800, y: 260 }, middle, view)).toEqual({
      x: 616,
      y: 160,
      side: { x: 1, y: 0 },
    });
    expect(wayTo({ x: 100, y: 260 }, middle, view)).toMatchObject({ x: 24, side: { x: -1, y: 0 } });
    expect(wayTo({ x: 1320, y: 900 }, middle, view)).toMatchObject({
      x: 320,
      side: { x: 0, y: 1 },
    });
  });

  it('RF146: never covers the objective at the top or the hints at the bottom', () => {
    expect(wayTo({ x: 1320, y: -900 }, middle, view)?.y).toBe(76);
    expect(wayTo({ x: 1320, y: 900 }, middle, view)?.y).toBe(276);
  });

  it('RF146: has only eight directions', () => {
    expect(wayTo({ x: 2320, y: 1160 }, middle, view)?.side).toEqual({ x: 1, y: 1 });
    expect(wayTo({ x: 2320, y: 360 }, middle, view)?.side).toEqual({ x: 1, y: 0 });
  });

  it('RF146: there is none when the goal is on the screen', () => {
    expect(wayTo({ x: 1500, y: 200 }, middle, view)).toBeUndefined();
    const nothing = { x: 0, y: 0, width: 0, height: 0 };
    expect(wayTo({ x: 1500, y: 200 }, middle, nothing)).toBeUndefined();
  });
});
