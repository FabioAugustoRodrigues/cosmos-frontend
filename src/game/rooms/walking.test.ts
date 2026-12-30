import { describe, expect, it } from 'vitest';
import type { Position, Solid } from './room';
import {
  FEET_RADIUS,
  paceAfter,
  personSolid,
  stride,
  touchesSolid,
  walk,
  WALK_SPEED,
  floorInFront,
} from './walking';

const box = (x: number, y: number, width: number, height: number): Solid => [
  { x, y },
  { x: x + width, y },
  { x: x + width, y: y + height },
  { x, y: y + height },
];

/** Holds a direction for some time, at 60 frames per second. */
function hold(from: Position, direction: Position, seconds: number, solids: Solid[]): Position {
  let position = from;
  for (let i = 0; i < seconds * 60; i++) {
    position = walk(position, stride(direction, 1 / 60), solids);
  }
  return position;
}

describe('pace', () => {
  it('RF07: answers in the first frame, and reaches the speed in a moment', () => {
    expect(paceAfter(0, true, 1 / 60)).toBeGreaterThanOrEqual(0.4);
    expect(paceAfter(0.4, true, 1 / 60)).toBeLessThan(1);
    expect(paceAfter(0.4, true, 0.12)).toBe(1);
  });

  it('RF07: stops in a moment, and does not slide', () => {
    expect(paceAfter(1, false, 1 / 60)).toBeGreaterThan(0);
    expect(paceAfter(1, false, 0.1)).toBe(0);
  });
});

describe('walking', () => {
  it.each([
    [1, 0],
    [0, -1],
    [1, 1],
    [-1, 1],
  ])('RF07: walks at the same speed in the direction %i, %i', (x, y) => {
    const move = stride({ x, y }, 1);

    expect(Math.hypot(move.x, move.y)).toBeCloseTo(WALK_SPEED);
  });

  it('RF07: stands still without a direction', () => {
    expect(stride({ x: 0, y: 0 }, 1)).toEqual({ x: 0, y: 0 });
  });

  it('RF07: stops at a wall', () => {
    const { x, y } = hold({ x: 0, y: 50 }, { x: 1, y: 0 }, 2, [box(100, 0, 20, 100)]);

    expect(x).toBeCloseTo(100 - FEET_RADIUS);
    expect(y).toBeCloseTo(50);
  });

  it('RF07: slides along a wall when walking against it on the diagonal', () => {
    const { x, y } = hold({ x: 90, y: 0 }, { x: 1, y: 1 }, 1, [box(100, -50, 20, 500)]);

    expect(x).toBeCloseTo(100 - FEET_RADIUS);
    expect(y).toBeGreaterThan(60);
  });

  it('RF07: slides along a leaning wall', () => {
    const leaning: Solid = [
      { x: 0, y: 100 },
      { x: 100, y: 0 },
      { x: 100, y: 100 },
    ];
    const { x, y } = hold({ x: 0, y: 50 }, { x: 1, y: 0 }, 1.5, [leaning]);

    expect(x).toBeGreaterThan(60);
    expect(y).toBeLessThan(40);
    expect(touchesSolid({ x, y }, [leaning])).toBe(false);
  });

  it('RF07: stops in a corner without shaking', () => {
    const corner = [box(100, 0, 20, 120), box(0, 100, 120, 20)];
    const first = hold({ x: 50, y: 50 }, { x: 1, y: 1 }, 2, corner);
    const second = hold(first, { x: 1, y: 1 }, 1, corner);

    expect(first.x).toBeCloseTo(100 - FEET_RADIUS);
    expect(first.y).toBeCloseTo(100 - FEET_RADIUS);
    expect(second.x).toBeCloseTo(first.x);
    expect(second.y).toBeCloseTo(first.y);
  });

  it('RF07: does not cross a thin wall, even after a long pause', () => {
    const { x } = walk({ x: 90, y: 50 }, { x: 60, y: 0 }, [box(100, 0, 1, 100)]);

    expect(x).toBeLessThan(100);
  });

  it('RF07: does not enter a space smaller than the feet', () => {
    const gap = [box(100, 0, 50, 50), box(100, 56, 50, 50)];

    expect(hold({ x: 80, y: 53 }, { x: 1, y: 0 }, 2, gap).x).toBeLessThan(105);
  });

  it('RF07: does not walk through people', () => {
    const { x } = hold({ x: 0, y: 50 }, { x: 1, y: 0 }, 1, [personSolid({ x: 50, y: 50 })]);

    expect(x).toBeLessThan(50);
  });

  it('RF58: finds the floor in front of something solid', () => {
    const table = [
      { x: 0, y: 0 },
      { x: 40, y: 0 },
      { x: 40, y: 20 },
      { x: 0, y: 20 },
    ];

    expect(floorInFront({ x: 20, y: 10 }, [table])).toEqual({ x: 20, y: 25 });
    expect(floorInFront({ x: 80, y: 10 }, [table])).toEqual({ x: 80, y: 10 });
  });
});
