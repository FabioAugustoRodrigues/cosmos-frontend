import { describe, expect, it } from 'vitest';
import { lagAfter } from './camera';
import { WALK_SPEED } from './walking';

const FRAME = 1 / 60;
const STILL = { x: 0, y: 0 };
const WALKING = { x: WALK_SPEED * FRAME, y: 0 };

function after(frames: number, moved: { x: number; y: number }, from = STILL) {
  let lag = from;
  for (let i = 0; i < frames; i++) lag = lagAfter(lag, moved, FRAME);
  return lag;
}

describe('camera', () => {
  it('RF07: stays a little behind who walks, and Rember is still in the middle', () => {
    expect(after(3, WALKING).x).toBeLessThan(2);
    expect(after(120, WALKING).x).toBeGreaterThan(5);
    expect(after(120, WALKING).x).toBeLessThan(8);
    expect(after(120, WALKING).y).toBe(0);
  });

  it('RF07: reaches who stops', () => {
    expect(Math.abs(after(120, STILL, after(120, WALKING)).x)).toBeLessThan(0.1);
  });

  it('RF07: goes at once to who was placed somewhere else', () => {
    expect(lagAfter({ x: 7, y: 0 }, { x: 300, y: 0 }, FRAME)).toEqual(STILL);
  });

  it('RF07: is the same on a fast and on a slow screen', () => {
    let fast = STILL;
    for (let i = 0; i < 60; i++) fast = lagAfter(fast, { x: WALKING.x / 2, y: 0 }, FRAME / 2);
    expect(fast.x).toBeCloseTo(after(30, WALKING).x, 3);
  });
});
